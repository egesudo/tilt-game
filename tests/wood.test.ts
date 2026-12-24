import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyWood, grainUV, WOOD_TILE, woodUrls, type WoodTextures } from '../src/game/look/wood';
import { roundedBox } from '../src/game/look/shapes';
import { boardTopGeometry } from '../src/game/objects/board';
import { createMaterials } from '../src/game/objects/materials';

/** u and v spans over the faces whose normal points up. */
function topSpans(geo: THREE.BufferGeometry): [number, number] {
  const uv = geo.attributes.uv;
  const nor = geo.attributes.normal;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    if (nor.getY(i) < 0.99) continue;
    u0 = Math.min(u0, uv.getX(i)); u1 = Math.max(u1, uv.getX(i));
    v0 = Math.min(v0, uv.getY(i)); v1 = Math.max(v1, uv.getY(i));
  }
  return [u1 - u0, v1 - v0];
}

const fake = (): WoodTextures => ({ map: new THREE.Texture(), normal: new THREE.Texture(), rough: new THREE.Texture() });

describe('real wood', () => {
  it('grain runs along the long side', () => {
    for (const geo of [roundedBox(8, 1, 0.4), roundedBox(0.4, 1, 8)]) {
      grainUV(geo, WOOD_TILE);
      const [u, v] = topSpans(geo);
      expect(u).toBeGreaterThan(3.5);
      expect(v).toBeLessThan(0.25);
    }
  });

  it('one tile spans two world units', () => {
    expect(WOOD_TILE).toBe(2);
    const geo = boardTopGeometry(10, 16, []);
    grainUV(geo, WOOD_TILE);
    const [u, v] = topSpans(geo);
    expect(u).toBeCloseTo(8, 5);
    expect(v).toBeCloseTo(5, 5);
  });

  it('applyWood puts the scanned maps on every wooden surface and keeps metal and holes', () => {
    const mats = createMaterials('low');
    const holeWall = (mats.holeWall as THREE.MeshStandardMaterial).color.getHex();
    const wood = fake();
    applyWood(mats, wood);
    for (const m of [mats.board, mats.terrain, mats.wall, mats.block, mats.frame]) {
      const s = m as THREE.MeshStandardMaterial;
      expect(s.map).toBe(wood.map);
      expect(s.normalMap).toBe(wood.normal);
      expect(s.roughnessMap).toBe(wood.rough);
    }
    expect((mats.metal as THREE.MeshStandardMaterial).map).not.toBe(wood.map);
    expect((mats.holeWall as THREE.MeshStandardMaterial).color.getHex()).toBe(holeWall);
    mats.dispose();
  });

  it('the high tier varnishes the wood', () => {
    const mats = createMaterials('high');
    applyWood(mats, fake());
    for (const m of [mats.board, mats.wall, mats.block, mats.frame]) {
      expect((m as THREE.MeshPhysicalMaterial).clearcoat).toBeGreaterThan(0.2);
    }
    mats.dispose();
  });

  it('the low tier loads the smaller files', () => {
    expect(woodUrls('high', '/b/').map).toContain('2k');
    expect(woodUrls('low', '/b/').map).toContain('1k');
    expect(woodUrls('low', '/b/').map.startsWith('/b/assets/wood/')).toBe(true);
  });
});
