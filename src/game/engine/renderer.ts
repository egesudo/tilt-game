import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { TextureLibrary } from '../look/library';
import { roundedBox } from '../look/shapes';
import { applyWood, grainUV, loadWood, type WoodTextures } from '../look/wood';
import { CameraDirector, type MoveReason, type Pose } from './intro';
import { createMaterials, createObjectView, type Materials, type ObjectView } from '../objects';
import { createView as createHoleView } from '../objects/hole';
import { PALETTE } from '../objects/materials';
import { buildFloorField, createTerrainMesh, hillsOf } from '../objects/terrain';
import { boardTopGeometry, cutHoles } from '../objects/board';
import { isPathBoard } from '../level/path';
import { floorMarks } from '../objects/marks';
import type { Simulation } from '../sim/simulation';
import { editorProjection, type EditorProjection, type EditorView, type Inset } from './editorView';
import { fitCamera } from './camera';
import { Burst } from '../fx/burst';
import { shakeOffset } from '../fx/shake';
import type { FeelFx } from '../feel/director';
import { GhostView, type GhostKind } from './ghostView';
import type { Ghost } from '../replay/ghost';
import type { GhostPose } from '../replay/pose';
import { needsFxaa, type Tier } from './quality';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { visualRotation } from './tilt';
import { LookFader } from '../look/fader';
import type { Look } from '../look/levelLook';

interface BallView {
  mesh: THREE.Mesh;
  sinkStart: number | null;
}

/** Three.js view of a Simulation. Owns no game state. */
/** What the renderer is drawing at: the tier, its DPR cap, the DPR actually used and whether FXAA runs. */
export interface RenderQuality {
  tier: Tier;
  dprCap: number;
  effectiveDpr: number;
  fxaa: boolean;
}

export class Renderer implements FeelFx {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  private readonly boardGroup = new THREE.Group();
  private readonly burstFx = new Burst();
  private shakeStrength = 0;
  private shakeStart = 0;
  private tier: Tier;
  private dprCap: number;
  private deviceDpr = 1;
  private lib: TextureLibrary;
  private mats: Materials;
  private readonly ballGeo = new THREE.SphereGeometry(CONFIG.ballRadius, 40, 28);
  private readonly balls = new Map<string, BallView>();
  private readonly views = new Map<string, ObjectView>();
  private ghostView: GhostView | null = null;
  /** Kept across board rebuilds (tier changes) while the level stays the same. */
  private ghost: { ghost: Ghost; kind: GhostKind } | null = null;
  private readonly sun: THREE.DirectionalLight;
  private level: LevelData | null = null;
  private size = { w: 1, h: 1 };
  private readonly axis = new THREE.Vector3();
  private wood: WoodTextures | null = null;
  private readonly hemi: THREE.HemisphereLight;
  private readonly cameraMoves = new CameraDirector();
  private playPose: Pose = { pos: [0, 20, 20], target: [0, 0, 0] };
  /** The soft studio light (the only light: the game is always plain). */
  private roomEnv: THREE.Texture | null = null;
  private disposed = false;
  /** Plan 8: the backdrop and path colours, eased on "Sonraki". */
  private readonly fader = new LookFader();
  /** Sandbox editor (Plan 9a): a straight-down orthographic view instead of the play camera. */
  private editor: { view: EditorView; inset: Inset } | null = null;
  private readonly ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

  constructor(canvas: HTMLCanvasElement, opts: { tier?: Tier } = {}) {
    this.tier = opts.tier ?? 'high';
    this.dprCap = CONFIG.look.tiers[this.tier].maxDpr;
    this.lib = new TextureLibrary({ size: CONFIG.look.tiers[this.tier].textureSize });
    this.mats = createMaterials(this.tier, this.lib);
    const L = CONFIG.look.light;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.toneMappingExposure = L.exposure;
    this.gl.shadowMap.enabled = true;

    this.scene.background = new THREE.Color(PALETTE.bg);
    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.roomEnv;
    this.scene.environmentIntensity = L.envIntensity;
    pmrem.dispose();
    this.startWood();

    // Warm, slightly low sun for long soft shadows; sky/ground fill keeps shadowed sides pastel.
    this.hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(L.sunColor, L.sunIntensity);
    this.sun.position.set(L.sunPos[0], L.sunPos[1], L.sunPos[2]);
    this.sun.castShadow = true;
    this.sun.shadow.bias = L.shadowBias;
    this.sun.shadow.normalBias = L.shadowNormalBias;
    this.scene.add(this.sun);
    this.applyShadowTier();

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.6;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.scene.add(this.boardGroup);
  }

  /** True while a camera move (the open fly-in, a restart, the win) is under way. */
  get cameraMoving(): boolean {
    return this.cameraMoves.active;
  }

  get quality(): RenderQuality {
    const effectiveDpr = Math.min(this.deviceDpr, this.dprCap);
    return { tier: this.tier, dprCap: this.dprCap, effectiveDpr, fxaa: needsFxaa(this.tier, effectiveDpr) };
  }

  /**
   * FXAA on the low tier under 2×. The scene is drawn to the screen exactly as on the high tier
   * (MSAA, tone mapping, untonemapped backdrop), then the finished frame is copied and smoothed:
   * drawing into a render target instead lost MSAA and tone-mapped the backdrop a second time.
   * Built the first time it is needed, then kept in step with the canvas.
   */
  private fxaa: { tex: THREE.FramebufferTexture; mat: THREE.ShaderMaterial; quad: FullScreenQuad } | null = null;

  private syncFxaa(): void {
    if (!this.quality.fxaa) return;
    const dpr = this.quality.effectiveDpr;
    const w = Math.max(1, Math.floor(this.size.w * dpr));
    const h = Math.max(1, Math.floor(this.size.h * dpr));
    if (this.fxaa && this.fxaa.tex.image.width === w && this.fxaa.tex.image.height === h) return;
    this.fxaa?.tex.dispose();
    const tex = new THREE.FramebufferTexture(w, h);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (!this.fxaa) {
      const mat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms),
        vertexShader: FXAAShader.vertexShader,
        fragmentShader: FXAAShader.fragmentShader,
        depthTest: false,
        depthWrite: false,
      });
      this.fxaa = { tex, mat, quad: new FullScreenQuad(mat) };
    } else this.fxaa.tex = tex;
    this.fxaa.mat.uniforms.tDiffuse!.value = tex;
    (this.fxaa.mat.uniforms.resolution!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  /** Switches tier and/or pixel-ratio cap; a tier change rebuilds materials and the board. */
  /**
   * Loads the scanned wood once, at the tier the game starts on; until it arrives (or if it never
   * does) the board keeps its drawn surfaces and stays playable.
   */
  private startWood(): void {
    if (typeof document === 'undefined') return;
    const loader = new THREE.TextureLoader();
    const aniso = Math.min(8, this.gl.capabilities.getMaxAnisotropy());
    loadWood(this.tier, (u) => loader.loadAsync(u), import.meta.env.BASE_URL)
      .then((w) => {
        if (this.disposed) {
          for (const t of Object.values(w)) t.dispose();
          return;
        }
        for (const t of Object.values(w)) t.anisotropy = aniso;
        this.wood = w;
        applyWood(this.mats, w);
      })
      .catch(() => {});
  }

  /** Starts (or, for a restart, cancels) a camera move: the intro on level open, the pull-back on a win. */
  startCameraMove(reason: MoveReason, reducedEffects: boolean): void {
    this.cameraMoves.start(reason, reducedEffects, performance.now());
  }

  /**
   * Debug: a rectangle on the page that shows only the board (CSS pixels): the largest upright rectangle
   * inside the board floor's projected outline, so every pixel in it is the board or something on it.
   */
  boardRect(): { x: number; y: number; w: number; h: number } {
    const b = this.level?.board;
    if (!b) return { x: 0, y: 0, w: 0, h: 0 };
    const v = new THREE.Vector3();
    const pt = (x: number, z: number) => {
      v.set(x, 0, z).applyMatrix4(this.boardGroup.matrixWorld).project(this.camera);
      return { x: ((v.x + 1) / 2) * this.size.w, y: ((1 - v.y) / 2) * this.size.h };
    };
    const [fl, fr, nl, nr] = [pt(-b.width / 2, -b.depth / 2), pt(b.width / 2, -b.depth / 2), pt(-b.width / 2, b.depth / 2), pt(b.width / 2, b.depth / 2)];
    const x0 = Math.max(fl.x, nl.x, 0);
    const x1 = Math.min(fr.x, nr.x, this.size.w);
    const y0 = Math.max(fl.y, fr.y, 0);
    const y1 = Math.min(nl.y, nr.y, this.size.h);
    // In page CSS pixels, like a screenshot clip: the canvas need not start at the page's corner.
    const c = this.gl.domElement.getBoundingClientRect();
    return { x: c.left + x0, y: c.top + y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
  }

  /** Switches to the editor's top-down view (null: back to the play camera). */
  setEditorView(view: EditorView | null, inset: Inset = { top: 0, bottom: 0 }): void {
    this.editor = view ? { view, inset } : null;
    this.fitEditor();
  }

  /** The editor's board ↔ canvas mapping (canvas-relative CSS px), or null outside the editor. */
  editorProjection(): EditorProjection | null {
    if (!this.editor || !this.level) return null;
    return editorProjection(this.level.board, this.editor.view, this.size, this.editor.inset);
  }

  private fitEditor(): void {
    const p = this.editorProjection();
    if (!p) return;
    const { w, h } = this.size;
    const u = p.unitPx;
    const c = p.toBoard(w / 2, h / 2);
    const o = this.ortho;
    o.left = -w / 2 / u;
    o.right = w / 2 / u;
    o.top = h / 2 / u;
    o.bottom = -h / 2 / u;
    o.position.set(c[0], 50, -c[1]);
    o.up.set(0, 0, -1);
    o.lookAt(c[0], 0, -c[1]);
    o.updateProjectionMatrix();
  }

  /** The player acted: an intro ends at once. */
  cameraInput(): void {
    this.cameraMoves.input();
  }

  setQuality(tier: Tier, dprCap: number): void {
    this.dprCap = dprCap;
    if (tier !== this.tier) {
      this.tier = tier;
      const oldMats = this.mats;
      const oldLib = this.lib;
      this.lib = new TextureLibrary({ size: CONFIG.look.tiers[tier].textureSize });
      this.mats = createMaterials(tier, this.lib);
      if (this.wood) applyWood(this.mats, this.wood);
      if (this.level) this.setLevel(this.level);
      oldMats.dispose();
      oldLib.dispose();
      this.applyShadowTier();
    }
    this.resize(this.size.w, this.size.h, this.deviceDpr);
  }

  private applyShadowTier(): void {
    const t = CONFIG.look.tiers[this.tier];
    // three r18x removed PCFSoftShadowMap: PCF softens with a disk of `radius` texels instead.
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.sun.shadow.radius = t.shadowRadius;
    this.sun.shadow.mapSize.set(t.shadowMapSize, t.shadowMapSize);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
  }

  get memory(): { geometries: number; textures: number } {
    const { geometries, textures } = this.gl.info.memory;
    return { geometries, textures };
  }

  setLevel(level: LevelData): void {
    this.clearBoard();
    this.boardGroup.add(this.burstFx.object);
    this.level = level;
    this.fitEditor();
    const { width: w, depth: d, wallHeight: h } = level.board;
    const hills = hillsOf(level.objects);
    // With hills or pits the base sinks below the deepest pit and a displaced surface sits on top.
    const minH = hills.length ? buildFloorField(w, d, hills, CONFIG.terrainCellsPerUnit).min : 0;
    // The tray's base sits below the deepest pit and below the holes, so holes are real openings.
    const base = Math.min(minH < 0 ? minH - 0.05 : 0, -CONFIG.look.holeDepth - 0.05);
    // Parkur: no tray, felt or rim; each path piece draws as its own beam (objects/path.ts).
    if (!isPathBoard(level)) this.addTray(level, base);
    for (const hole of level.holes) this.addView(hole.id, createHoleView(hole, this.mats));
    const marked = floorMarks(level.holes, level.objects);
    level.objects.forEach((o, i) => this.addView(o.id, createObjectView(o, this.mats, h, i, level.holes, marked)));
    this.addBalls(level);
    const s = this.sun.shadow.camera;
    const ext = Math.max(w, d) / 2 + 3;
    s.left = -ext; s.right = ext; s.top = ext; s.bottom = -ext; s.near = 1; s.far = 60;
    s.updateProjectionMatrix();
    this.refit();
  }

  /** The wooden tray: felt base, the felt top (flat or hills) with its openings, and the four rims. */
  private addTray(level: LevelData, base: number): void {
    const { width: w, depth: d, wallHeight: h } = level.board;
    const t = CONFIG.wallThickness;
    const hills = hillsOf(level.objects);
    const floorGeo = new THREE.BoxGeometry(w + 2 * t, 0.5, d + 2 * t);
    grainUV(floorGeo);
    const floor = new THREE.Mesh(floorGeo, this.mats.felt);
    floor.name = 'tray';
    floor.position.y = base - 0.25;
    floor.receiveShadow = true;
    this.boardGroup.add(floor);
    // The felt itself: flat with openings, or the hill surface with the same openings.
    const top = hills.length
      ? createTerrainMesh(w, d, hills, CONFIG.terrainCellsPerUnit, this.mats.terrain)
      : new THREE.Mesh(boardTopGeometry(w, d, level.holes), this.mats.felt);
    if (hills.length) {
      const cut = cutHoles(top.geometry, level.holes, w, d, CONFIG.terrainCellsPerUnit, hills);
      top.geometry.dispose();
      top.geometry = cut;
    }
    grainUV(top.geometry);
    top.name = 'felt';
    top.receiveShadow = true;
    top.castShadow = true;
    this.boardGroup.add(top);

    const rim: [number, number, number, number][] = [
      [w / 2 + t / 2, 0, t, d + 2 * t],
      [-w / 2 - t / 2, 0, t, d + 2 * t],
      [0, d / 2 + t / 2, w, t],
      [0, -d / 2 - t / 2, w, t],
    ];
    for (const [x, z, sx, sz] of rim) {
      // Wooden tray rim: rounded, grain in world units so every side reads the same.
      const geo = roundedBox(sx, h - base, sz);
      grainUV(geo);
      const m = new THREE.Mesh(geo, this.mats.wood);
      m.name = 'rim';
      m.position.set(x, (h + base) / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.boardGroup.add(m);
    }
  }

  private addBalls(level: LevelData): void {
    for (const b of level.balls) {
      const mesh = new THREE.Mesh(this.ballGeo, this.mats.ball(b.color ?? 'silver'));
      mesh.castShadow = true;
      this.boardGroup.add(mesh);
      this.balls.set(b.id, { mesh, sinkStart: null });
    }
    this.ghostView = new GhostView(level, this.ballGeo);
    this.boardGroup.add(this.ghostView.root);
    if (this.ghost && this.ghost.ghost.levelId !== level.id) this.ghost = null;
    if (this.ghost) this.ghostView.set(this.ghost.ghost, this.ghost.kind);
  }

  /** Debug (e2e): whether a ball's mesh is drawn. */
  ballVisible(id: string): boolean {
    return this.balls.get(id)?.mesh.visible ?? false;
  }

  /** Debug (e2e): the named parts of the board — tray, felt, rim, path, … */
  boardParts(): string[] {
    return this.boardGroup.children.map((c) => c.name).filter(Boolean);
  }

  private addView(id: string, view: ObjectView): void {
    this.views.set(id, view);
    this.boardGroup.add(view.root);
  }

  /** Shows (or with null hides) a ghost replay on the current board. */
  setGhost(ghost: Ghost | null, kind: GhostKind): void {
    this.ghost = ghost ? { ghost, kind } : null;
    this.ghostView?.set(ghost, kind);
  }

  /** Ghost balls currently drawn (debug). */
  ghostVisibleBalls(): number {
    const v = this.ghostView;
    if (!v || !v.root.visible) return 0;
    return v.balls().filter((m) => m.visible).length;
  }

  private clearBoard(): void {
    this.ghostView?.dispose();
    this.ghostView = null;
    for (const v of this.views.values()) v.dispose?.();
    this.views.clear();
    this.boardGroup.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry !== this.ballGeo) mesh.geometry.dispose();
    });
    this.boardGroup.clear();
    this.balls.clear();
  }

  /** Plan 8: the level's look; with `fade` it eases in from the look on screen. */
  setLook(look: Look, fade: boolean, now: number = performance.now()): void {
    this.fader.show(look, fade, now);
  }

  /** The look as drawn at `now` (moving while a fade runs). */
  lookAt(now: number = performance.now()): Look & { moving: boolean } {
    return this.fader.at(now);
  }

  private applyLook(now: number): void {
    const lk = this.fader.at(now);
    (this.scene.background as THREE.Color).set(lk.bg);
    if (lk.path) {
      this.mats.pathTop.color.set(lk.path);
      // 25 % darker in sRGB, as the eye reads it.
      const n = parseInt(lk.path.slice(1), 16);
      this.mats.pathSide.color.setRGB((((n >> 16) & 255) * 0.75) / 255, (((n >> 8) & 255) * 0.75) / 255, ((n & 255) * 0.75) / 255, THREE.SRGBColorSpace);
    }
  }

  render(sim: Simulation, now: number = performance.now(), ghostPose: GhostPose | null = null): void {
    this.applyLook(now);
    const r = visualRotation(sim.tilt, CONFIG.visualTiltFactor);
    this.axis.set(r.axis.x, r.axis.y, r.axis.z);
    this.boardGroup.quaternion.setFromAxisAngle(this.axis, r.angle);
    const pose = this.cameraMoves.pose(this.playPose, now);
    this.camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    this.camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);

    const states = sim.objectStates();
    for (const [id, view] of this.views) view.update?.(states.get(id), now);

    for (const b of sim.balls()) {
      const view = this.balls.get(b.id);
      if (!view) continue;
      const { mesh } = view;
      if (!b.captured) {
        view.sinkStart = null;
        mesh.visible = true;
        mesh.scale.setScalar(1);
        mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
        mesh.quaternion.set(b.rot.x, b.rot.y, b.rot.z, b.rot.w);
        continue;
      }
      if (b.fell) {
        // Off the path: drawn falling until the sim takes it out of play, then gone.
        mesh.visible = false;
        continue;
      }
      view.sinkStart ??= now;
      const k = Math.min(1, (now - view.sinkStart) / CONFIG.sinkMs);
      const ease = 1 - (1 - k) * (1 - k);
      mesh.position.set(b.pos.x, CONFIG.ballRadius - ease * 0.7, b.pos.z);
      mesh.scale.setScalar(1 - 0.35 * ease);
      mesh.visible = k < 1;
    }
    this.ghostView?.update(ghostPose, now);
    this.burstFx.update(now);
    if (this.editor) {
      this.gl.render(this.scene, this.ortho);
      return;
    }
    // The shake moves the camera for this frame only, so it never drifts.
    const o = shakeOffset(this.shakeStrength, now - this.shakeStart);
    this.camera.position.x += o.x;
    this.camera.position.y += o.y;
    this.gl.render(this.scene, this.camera);
    if (this.fxaa && this.quality.fxaa) {
      this.gl.copyFramebufferToTexture(this.fxaa.tex);
      this.fxaa.quad.render(this.gl);
    }
    this.camera.position.x -= o.x;
    this.camera.position.y -= o.y;
  }

  resize(w: number, h: number, dpr: number): void {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) };
    this.deviceDpr = dpr;
    this.gl.setPixelRatio(Math.min(dpr, this.dprCap));
    this.gl.setSize(this.size.w, this.size.h, false);
    this.syncFxaa();
    this.refit();
    this.fitEditor();
  }

  private refit(): void {
    if (!this.level) return;
    fitCamera(this.camera, this.level.board, this.size.w / this.size.h, {
      pitchDeg: CONFIG.look.pitchDeg,
      margin: 0.04,
      tiltDeg: this.level.board.maxTiltDeg * CONFIG.visualTiltFactor,
    });
    const p = this.camera.position;
    this.playPose = { pos: [p.x, p.y, p.z], target: [0, 0, 0] };
  }

  /** Goal particle ring at a hole (level coordinates). */
  burst(at: [number, number]): void {
    this.burstFx.start(at, performance.now());
  }

  /** Camera shake; a stronger hit takes over a weaker one still running. */
  shake(strength: number): void {
    const now = performance.now();
    const left = Math.max(0, 1 - (now - this.shakeStart) / CONFIG.fx.shakeMs) * this.shakeStrength;
    if (strength < left) return;
    this.shakeStrength = strength;
    this.shakeStart = now;
  }

  dispose(): void {
    this.disposed = true;
    this.fxaa?.tex.dispose();
    this.fxaa?.mat.dispose();
    this.fxaa?.quad.dispose();
    this.roomEnv?.dispose();
    if (this.wood) for (const t of Object.values(this.wood)) t.dispose();
    this.clearBoard();
    this.burstFx.dispose();
    this.ballGeo.dispose();
    this.mats.dispose();
    this.lib.dispose();
    this.scene.environment?.dispose();
    this.gl.dispose();
  }
}
