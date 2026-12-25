import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { TextureLibrary } from '../look/library';
import { roundedBox } from '../look/shapes';
import { applyWood, grainUV, loadWood, type WoodTextures } from '../look/wood';
import type { Backdrop, PlaceId } from '../places/places';
import { PLACE_SCENES, type PlaceScene } from '../places/scenes';
import { PlaceLoader } from './placeLoader';
import { CameraDirector, type MoveReason, type Pose } from './intro';
import { createMaterials, createObjectView, type Materials, type ObjectView } from '../objects';
import { createView as createHoleView } from '../objects/hole';
import { PALETTE } from '../objects/materials';
import { buildFloorField, createTerrainMesh, hillsOf } from '../objects/terrain';
import { boardTopGeometry, cutHoles } from '../objects/board';
import { isPathBoard } from '../level/path';
import { floorMarks } from '../objects/marks';
import type { Simulation } from '../sim/simulation';
import { fitCamera } from './camera';
import { Burst } from '../fx/burst';
import { shakeOffset } from '../fx/shake';
import type { FeelFx } from '../feel/director';
import { GhostView, type GhostKind } from './ghostView';
import type { Ghost } from '../replay/ghost';
import type { GhostPose } from '../replay/pose';
import { needsFxaa, type Tier } from './quality';
import { panoYawDeg, type Dir, type PlateView } from '../places/plate';
import PLATE_VIEWS from '../places/plate-views.json';
import { Backplate, placeYawDeg } from './backplate';
import { LifeHost } from './lifeHost';
import '../places/life/all';
import { PLATE_HOOK } from '../places/life/common';
import type { LifeEventKind } from '../places/life/life';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { visualRotation } from './tilt';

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
  private readonly ground: THREE.Mesh;
  private readonly cameraMoves = new CameraDirector();
  private playPose: Pose = { pos: [0, 20, 20], target: [0, 0, 0] };
  private placeScene: PlaceScene | null = null;
  /** When the current place went on screen (its sway counts from here). */
  private placeShownAt = 0;
  /** The sharp plates of the place on screen, once both have loaded (Plan 7a). */
  private plates: Backplate[] = [];
  /** Bumped on every place change and on dispose: a plate load that comes back late is dropped. */
  private plateToken = 0;
  private platesVisible = true;
  /** The place's living layers (Plan 7a), between the board and the plates. */
  private readonly life = new LifeHost();
  private reducedEffects = false;
  /** Heard life events (a flock, an eagle, a meteor) for the game to pass on to sound. */
  onLifeEvent: ((kind: LifeEventKind) => void) | null = null;
  /** Called when a place's panorama is put on screen. */
  onPlaceShown: (() => void) | null = null;
  private placeBg: THREE.Texture | null = null;
  private placeEnv: THREE.WebGLRenderTarget | null = null;
  /** The soft studio light the flat backdrop uses; kept so the plain backdrop can return to it. */
  private roomEnv: THREE.Texture | null = null;
  private readonly places = new PlaceLoader<THREE.Texture>(
    (id) => this.loadPlace(id),
    (id, tex) => this.showPlace(id, tex),
    (tex) => tex.dispose(),
  );
  private disposed = false;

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
    this.ground = ground;
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.6;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.scene.add(this.boardGroup);
    this.scene.add(this.life.object);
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
   * Debug (plate measuring): the camera's view rays in world space as last drawn — the four
   * corners and four edge midpoints of the screen.
   */
  viewCorners(): Dir[] {
    this.camera.updateMatrixWorld();
    const out: Dir[] = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const p = new THREE.Vector3(x, y, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
      out.push([p.x, p.y, p.z]);
    }
    return out;
  }

  /**
   * Loads the place's two sharp plates behind the panorama. Both must arrive (and the place must still
   * be the one on screen) before either shows; a failed load simply leaves the panorama.
   */
  private loadPlates(sc: PlaceScene): void {
    const token = ++this.plateToken;
    this.clearPlates();
    if (typeof document === 'undefined') return;
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;
    Promise.allSettled([loader.loadAsync(base + sc.plates.play), loader.loadAsync(base + sc.plates.far)]).then((r) => {
      const texs = r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []));
      if (token !== this.plateToken || this.disposed || texs.length < 2) {
        for (const t of texs) t.dispose();
        return;
      }
      const views = PLATE_VIEWS as Record<'play' | 'far', PlateView>;
      this.plates = (['play', 'far'] as const).map((k, i) => {
        const t = texs[i];
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, this.gl.capabilities.getMaxAnisotropy());
        // Cut in the panorama's own frame, at the yaw the background shows the measured view at.
        const p = new Backplate({ ...views[k], yawDeg: panoYawDeg(views[k].yawDeg, sc.rotationDeg) }, t);
        p.object.visible = this.platesVisible;
        this.scene.add(p.object);
        return p;
      });
      const far = this.plates[1]!;
      PLATE_HOOK.far = { setSway: (a, t) => far.setSway(a, t), width: (texs[1]!.image as { width: number }).width };
    });
  }

  private clearPlates(): void {
    PLATE_HOOK.far = null;
    for (const p of this.plates) p.dispose();
    this.plates = [];
  }

  /** "Reduce effects": no life at all (spec §4.3). */
  setReducedEffects(on: boolean): void {
    if (on === this.reducedEffects) return;
    this.reducedEffects = on;
    this.life.setPlace(this.placeScene ? this.places.shown : null, this.tier, on);
  }

  /** The board's bounding radius about its centre (the origin), walls and tilt included. */
  private boardRadius(): number {
    const b = this.level?.board;
    return b ? Math.hypot(b.width / 2 + CONFIG.wallThickness, b.depth / 2 + CONFIG.wallThickness, b.wallHeight + 1) + 1 : 20;
  }

  /** Debug: the life layers of the place on screen. */
  lifeLayers(): string[] {
    return this.life.ids();
  }

  /** Debug: how many things in a life layer are moving now. */
  lifeActive(id: string): number {
    return this.life.active(id);
  }

  /** Debug: start one occurrence of a life event now. */
  triggerLife(id: string): void {
    this.life.trigger(id, performance.now());
  }

  /** Debug: hide or show every life layer. */
  setLifeVisible(on: boolean): void {
    this.life.object.visible = on;
  }

  /** Debug: hold life at time `ms` (null resumes). */
  freezeLife(ms: number | null): void {
    this.life.freeze(ms);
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

  /** Debug: how many sharp plates are on screen. */
  platesShown(): number {
    return this.plates.length;
  }

  /** Debug: hide or show the sharp plates (alignment checks). */
  setPlatesVisible(on: boolean): void {
    this.platesVisible = on;
    for (const p of this.plates) p.object.visible = on;
  }

  /** The player acted: an intro ends at once. */
  cameraInput(): void {
    this.cameraMoves.input();
  }

  /**
   * Puts the toy in a place; until its panorama arrives (or if it never does) the flat backdrop stays.
   * 'plain' goes back to the flat cream backdrop and studio light, with no photo, plates or life.
   */
  setPlace(id: Backdrop): void {
    if (id !== 'plain') return this.places.choose(id);
    this.places.clear();
    this.showFlat();
  }

  private showFlat(): void {
    if (!this.placeScene && !this.placeBg) return;
    const L = CONFIG.look.light;
    this.clearPlates();
    this.life.setPlace(null, this.tier, this.reducedEffects);
    this.placeScene = null;
    this.placeBg?.dispose();
    this.placeEnv?.dispose();
    this.placeBg = null;
    this.placeEnv = null;
    this.scene.background = new THREE.Color(PALETTE.bg);
    this.scene.environment = this.roomEnv;
    this.scene.environmentIntensity = L.envIntensity;
    this.scene.backgroundRotation.set(0, 0, 0);
    this.scene.environmentRotation.set(0, 0, 0);
    this.ground.visible = true;
    this.gl.toneMappingExposure = L.exposure;
    this.sun.color.setHex(L.sunColor);
    this.sun.intensity = L.sunIntensity;
    this.hemi.color.setHex(L.hemiSky);
    this.hemi.groundColor.setHex(L.hemiGround);
    this.hemi.intensity = L.hemiIntensity;
    this.onPlaceShown?.();
  }

  /** The place on screen, or null while the flat backdrop shows. */
  get placeShown(): PlaceId | null {
    return this.places.shown;
  }

  private loadPlace(id: PlaceId): Promise<THREE.Texture> {
    const sc = PLACE_SCENES[id];
    if (!sc || typeof document === 'undefined') return Promise.reject(new Error(`no scene for ${id}`));
    return new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + sc.file(this.tier));
  }

  private showPlace(id: PlaceId, tex: THREE.Texture): void {
    const sc = PLACE_SCENES[id]!;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    // Light and reflections come from a 1k copy: the generator sizes its cube from the source width,
    // and a 4k source would cost a phone a long first frame for no visible gain in soft light.
    const small = document.createElement('canvas');
    small.width = 1024;
    small.height = 512;
    small.getContext('2d')!.drawImage(tex.image as CanvasImageSource, 0, 0, 1024, 512);
    const envSrc = new THREE.CanvasTexture(small);
    envSrc.mapping = THREE.EquirectangularReflectionMapping;
    envSrc.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.gl);
    const env = pmrem.fromEquirectangular(envSrc);
    pmrem.dispose();
    envSrc.dispose();
    this.placeBg?.dispose();
    this.placeEnv?.dispose();
    this.placeBg = tex;
    this.placeEnv = env;
    this.placeScene = sc;
    this.placeShownAt = performance.now();
    this.loadPlates(sc);
    this.life.setPlace(id, this.tier, this.reducedEffects);
    const rot = THREE.MathUtils.degToRad(sc.rotationDeg);
    this.scene.background = tex;
    // The toy floats in a place: no table under it to catch a shadow.
    this.ground.visible = false;
    this.scene.environment = env.texture;
    this.scene.backgroundRotation.set(0, rot, 0);
    this.scene.environmentRotation.set(0, rot, 0);
    this.scene.environmentIntensity = sc.envIntensity;
    this.gl.toneMappingExposure = sc.exposure;
    this.sun.color.setHex(sc.sunColor);
    this.sun.intensity = sc.sunIntensity;
    this.hemi.color.setHex(sc.hemiSky);
    this.hemi.groundColor.setHex(sc.hemiGround);
    this.hemi.intensity = sc.hemiIntensity;
    this.onPlaceShown?.();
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
      if (this.placeScene) this.life.setPlace(this.places.shown, tier, this.reducedEffects);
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

  render(sim: Simulation, now: number = performance.now(), ghostPose: GhostPose | null = null): void {
    const r = visualRotation(sim.tilt, CONFIG.visualTiltFactor);
    this.axis.set(r.axis.x, r.axis.y, r.axis.z);
    this.boardGroup.quaternion.setFromAxisAngle(this.axis, r.angle);
    const pose = this.cameraMoves.pose(this.playPose, now);
    this.camera.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    this.camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    const sc = this.placeScene;
    if (sc) {
      const yaw = placeYawDeg(sc, this.placeShownAt, now, this.tier);
      this.scene.backgroundRotation.y = THREE.MathUtils.degToRad(yaw);
      // Life lives just behind the board; the far plane (and with it the plates) is pushed beyond it.
      const behindBoard = this.camera.position.length() + this.boardRadius();
      const needFar = LifeHost.reach(behindBoard) * 1.4;
      if (this.camera.far < needFar) {
        this.camera.far = needFar;
        this.camera.updateProjectionMatrix();
      }
      for (const p of this.plates) p.update(this.camera.position, yaw, this.camera.far);
      const halfH = this.camera.fov / 2;
      const halfW = THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(halfH)) * this.camera.aspect));
      for (const k of this.life.update(now, this.camera.position, yaw, behindBoard, { halfW, halfH })) this.onLifeEvent?.(k);
    }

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
    this.plateToken++;
    this.clearPlates();
    this.life.dispose();
    this.places.dispose();
    this.placeBg?.dispose();
    this.placeEnv?.dispose();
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
