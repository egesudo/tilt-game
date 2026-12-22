import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from '../config';
import type { LevelData } from '../level/schema';
import { createMaterials, createObjectView, type Materials, type ObjectView } from '../objects';
import { createView as createHoleView } from '../objects/hole';
import { PALETTE } from '../objects/materials';
import { buildFloorField, createTerrainMesh, hillsOf } from '../objects/terrain';
import type { Simulation } from '../sim/simulation';
import { fitCamera } from './camera';
import { visualRotation } from './tilt';

interface BallView {
  mesh: THREE.Mesh;
  sinkStart: number | null;
}

/** Three.js view of a Simulation. Owns no game state. */
export class Renderer {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  private readonly boardGroup = new THREE.Group();
  private readonly mats: Materials = createMaterials();
  private readonly ballGeo = new THREE.SphereGeometry(CONFIG.ballRadius, 40, 28);
  private readonly balls = new Map<string, BallView>();
  private readonly views = new Map<string, ObjectView>();
  private readonly sun: THREE.DirectionalLight;
  private level: LevelData | null = null;
  private size = { w: 1, h: 1 };
  private readonly axis = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.scene.background = new THREE.Color(PALETTE.bg);
    const pmrem = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.scene.add(new THREE.HemisphereLight(0xffffff, PALETTE.board, 0.9));
    this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
    this.sun.position.set(-6, 16, 9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.radius = 4;
    this.scene.add(this.sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.6;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.scene.add(this.boardGroup);
  }

  setLevel(level: LevelData): void {
    this.clearBoard();
    this.level = level;
    const { width: w, depth: d, wallHeight: h } = level.board;
    const t = CONFIG.wallThickness;

    const hills = hillsOf(level.objects);
    // With hills or pits the base sinks below the deepest pit and a displaced surface sits on top.
    const minH = hills.length ? buildFloorField(w, d, hills, CONFIG.terrainCellsPerUnit).min : 0;
    const base = minH < 0 ? minH - 0.05 : 0;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * t, 0.5, d + 2 * t), this.mats.board);
    floor.position.y = base - 0.25;
    floor.receiveShadow = true;
    floor.castShadow = true;
    this.boardGroup.add(floor);
    if (hills.length) this.boardGroup.add(createTerrainMesh(w, d, hills, CONFIG.terrainCellsPerUnit, this.mats.terrain));

    const rim: [number, number, number, number][] = [
      [w / 2 + t / 2, 0, t, d + 2 * t],
      [-w / 2 - t / 2, 0, t, d + 2 * t],
      [0, d / 2 + t / 2, w, t],
      [0, -d / 2 - t / 2, w, t],
    ];
    for (const [x, z, sx, sz] of rim) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h - base, sz), this.mats.wall);
      m.position.set(x, (h + base) / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.boardGroup.add(m);
    }

    for (const hole of level.holes) this.addView(hole.id, createHoleView(hole, this.mats));
    for (const o of level.objects) this.addView(o.id, createObjectView(o, this.mats, h));

    for (const b of level.balls) {
      const mesh = new THREE.Mesh(this.ballGeo, this.mats.ball(b.color ?? 'silver'));
      mesh.castShadow = true;
      this.boardGroup.add(mesh);
      this.balls.set(b.id, { mesh, sinkStart: null });
    }

    const s = this.sun.shadow.camera;
    const ext = Math.max(w, d) / 2 + 3;
    s.left = -ext; s.right = ext; s.top = ext; s.bottom = -ext; s.near = 1; s.far = 60;
    s.updateProjectionMatrix();
    this.refit();
  }

  private addView(id: string, view: ObjectView): void {
    this.views.set(id, view);
    this.boardGroup.add(view.root);
  }

  private clearBoard(): void {
    for (const v of this.views.values()) v.dispose?.();
    this.views.clear();
    this.boardGroup.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry !== this.ballGeo) mesh.geometry.dispose();
    });
    this.boardGroup.clear();
    this.balls.clear();
  }

  render(sim: Simulation, now: number = performance.now()): void {
    const r = visualRotation(sim.tilt, CONFIG.visualTiltFactor);
    this.axis.set(r.axis.x, r.axis.y, r.axis.z);
    this.boardGroup.quaternion.setFromAxisAngle(this.axis, r.angle);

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
      view.sinkStart ??= now;
      const k = Math.min(1, (now - view.sinkStart) / CONFIG.sinkMs);
      const ease = 1 - (1 - k) * (1 - k);
      mesh.position.set(b.pos.x, CONFIG.ballRadius - ease * 0.7, b.pos.z);
      mesh.scale.setScalar(1 - 0.35 * ease);
      mesh.visible = k < 1;
    }
    this.gl.render(this.scene, this.camera);
  }

  resize(w: number, h: number, dpr: number): void {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) };
    this.gl.setPixelRatio(Math.min(dpr, 2));
    this.gl.setSize(this.size.w, this.size.h, false);
    this.refit();
  }

  private refit(): void {
    if (!this.level) return;
    fitCamera(this.camera, this.level.board, this.size.w / this.size.h, {
      pitchDeg: 30,
      margin: 0.04,
      tiltDeg: this.level.board.maxTiltDeg * CONFIG.visualTiltFactor,
    });
  }

  dispose(): void {
    this.clearBoard();
    this.ballGeo.dispose();
    this.mats.dispose();
    this.scene.environment?.dispose();
    this.gl.dispose();
  }
}
