import * as THREE from 'three';
import type { Tier } from './quality';
import { plateFrame, type PlateView } from '../places/plate';
import type { PlaceScene } from '../places/scenes';

/** How far in front of the camera a plate hangs: well behind the board, inside the camera's far plane. */
export const PLATE_DISTANCE = 150;
/** The plate's farthest corner sits at this share of the camera's far plane (the far plane follows the level). */
const FAR_SHARE = 0.9;
/** The share of each edge over which a plate fades into the panorama behind it. */
const EDGE_FADE = 0.06;

/**
 * The place's turn about the vertical now: its fixed `rotationDeg`, plus — on the high tier — a slow
 * sway counted from when the place was shown, so the sharp plates never drift out of view.
 */
export function placeYawDeg(scene: PlaceScene, shownAtMs: number, nowMs: number, tier: Tier): number {
  if (tier !== 'high' || !scene.swayDeg) return scene.rotationDeg;
  return scene.rotationDeg + scene.swayDeg * Math.sin((2 * Math.PI * (nowMs - shownAtMs)) / (scene.swayPeriodSec * 1000));
}

/**
 * A sharp picture of part of a place (Plan 7a), hung in front of the blurrier panorama. It is cut in
 * the panorama's own frame, so it turns with the place exactly as the background does; it follows the
 * camera's position so it sits at the horizon like the panorama itself.
 */
export class Backplate {
  readonly object = new THREE.Group();
  readonly mesh: THREE.Mesh;
  /** Plants sway (mountain life): amplitude in UV units (0 = still) and time in seconds. */
  readonly sway = { amp: { value: 0 }, time: { value: 0 } };
  /** Distance from the camera to the plate's farthest corner, at scale 1. */
  private readonly cornerDist: number;

  constructor(view: PlateView, tex: THREE.Texture) {
    const f = plateFrame(view);
    this.cornerDist = PLATE_DISTANCE * Math.hypot(1, f.halfW, f.halfH);
    const geo = new THREE.PlaneGeometry(2 * f.halfW * PLATE_DISTANCE, 2 * f.halfH * PLATE_DISTANCE);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    // The edges fade so the plate melts into the panorama instead of showing a seam.
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSwayAmp = this.sway.amp;
      sh.uniforms.uSwayTime = this.sway.time;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSwayAmp;\nuniform float uSwayTime;').replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Green-dominant pixels (plants) sway sideways at 0.4 Hz, a little out of step across the picture.
        if (uSwayAmp > 0.0) {
          float green = smoothstep(0.0, 0.05, sampledDiffuseColor.g - max(sampledDiffuseColor.r, sampledDiffuseColor.b));
          vec2 off = vec2(sin(uSwayTime * 2.513 + vMapUv.y * 160.0 + vMapUv.x * 40.0) * uSwayAmp, 0.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv + off).rgb, green);
        }
        vec2 e = min(vMapUv, 1.0 - vMapUv);
        diffuseColor.a *= smoothstep(0.0, ${EDGE_FADE.toFixed(3)}, e.x) * smoothstep(0.0, ${EDGE_FADE.toFixed(3)}, e.y);`,
      );
    };
    this.mesh = new THREE.Mesh(geo, mat);
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(...f.right),
      new THREE.Vector3(...f.up),
      new THREE.Vector3(-f.forward[0], -f.forward[1], -f.forward[2]),
    );
    this.mesh.quaternion.setFromRotationMatrix(basis);
    this.mesh.position.set(f.forward[0], f.forward[1], f.forward[2]).multiplyScalar(PLATE_DISTANCE);
    this.mesh.frustumCulled = false;
    // Behind everything else that is see-through: life (−5) and the board's own effects (0).
    this.mesh.renderOrder = -10;
    this.object.add(this.mesh);
  }

  /**
   * Follows the camera's position and the place's current turn (the background's `rotation.y`), and
   * scales about the camera so the plate stays inside its far plane (its angular size is unchanged).
   */
  update(camPos: THREE.Vector3, yawDeg: number, far: number): void {
    this.object.position.copy(camPos);
    this.object.scale.setScalar((FAR_SHARE * far) / this.cornerDist);
    // An object's rotation.y = β moves a direction at yaw φ to φ − β; the background at world yaw φ
    // shows panorama yaw φ + yawDeg (panoYawDeg), so a plate cut at panorama yaw P belongs at P − yawDeg.
    this.object.rotation.y = THREE.MathUtils.degToRad(yawDeg);
  }

  /** `amp` in UV units (0 stops it), `nowMs` the clock. */
  setSway(amp: number, nowMs: number): void {
    this.sway.amp.value = amp;
    this.sway.time.value = nowMs / 1000;
  }

  dispose(): void {
    this.object.removeFromParent();
    this.mesh.geometry.dispose();
    const m = this.mesh.material as THREE.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
  }
}
