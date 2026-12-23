import * as THREE from 'three';
import { CONFIG } from '../config';
import { PALETTE } from '../objects/materials';

/** Coral and white points that ring out of a goal hole and fade (lives in the board group, so it tilts with it). */
export class Burst {
  readonly object: THREE.Points;
  private readonly pos: THREE.BufferAttribute;
  private readonly mat: THREE.PointsMaterial;
  private at: [number, number] = [0, 0];
  private startMs = -Infinity;

  constructor() {
    const n = CONFIG.fx.burstCount;
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const col = new Float32Array(n * 3);
    const coral = new THREE.Color(PALETTE.accent);
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? coral : new THREE.Color(0xffffff);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.pos);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mat = new THREE.PointsMaterial({ size: 0.14, vertexColors: true, transparent: true, depthWrite: false });
    this.object = new THREE.Points(geo, this.mat);
    this.object.visible = false;
    this.object.frustumCulled = false;
  }

  start(at: [number, number], now: number): void {
    this.at = at;
    this.startMs = now;
    this.update(now);
  }

  update(now: number): void {
    const { burstCount: n, burstMs, burstSpeed } = CONFIG.fx;
    const k = (now - this.startMs) / burstMs;
    this.object.visible = k >= 0 && k < 1;
    if (!this.object.visible) return;
    const r = 0.1 + burstSpeed * ((now - this.startMs) / 1000);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.pos.setXYZ(i, this.at[0] + Math.cos(a) * r, 0.08, -this.at[1] + Math.sin(a) * r);
    }
    this.pos.needsUpdate = true;
    this.mat.opacity = 1 - k;
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.mat.dispose();
  }
}
