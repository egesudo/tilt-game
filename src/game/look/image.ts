import * as THREE from 'three';

/** RGBA pixels, row by row; row index grows with texture v. */
export interface PixelImage {
  size: number;
  data: Uint8ClampedArray;
}

export function blankImage(size: number): PixelImage {
  return { size, data: new Uint8ClampedArray(size * size * 4) };
}

/**
 * Tangent-space normal map (OpenGL convention, +Y = +v) from a tileable height field.
 * A slope rising toward +x gives R < 128; rising toward +v (next row) gives G < 128.
 */
export function normalFromHeight(h: Float32Array, size: number, strength: number): PixelImage {
  const img = blankImage(size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((at(x + 1, y) - at(x - 1, y)) / 2) * strength;
      const dy = ((at(x, y + 1) - at(x, y - 1)) / 2) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  return img;
}

/** Repeat-wrapped, mipmapped texture over the image's own buffer. */
export function toDataTexture(img: PixelImage, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(img.data, img.size, img.size, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
