import * as THREE from 'three';

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;

function drawSymbol(g: CanvasRenderingContext2D, symbol: string, x: number, y: number, size: number, fill: string): void {
  g.fillStyle = fill;
  g.font = `700 ${size}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(symbol, x, y);
}

/** Equirectangular ball skin: the colour with its symbol on both sides, so it shows while rolling. */
export function ballSymbolTexture(colour: number, symbol: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = css(colour);
  g.fillRect(0, 0, 256, 128);
  for (const x of [64, 192]) drawSymbol(g, symbol, x, 64, 44, 'rgba(255,255,255,0.92)');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The symbol alone, in the hole's colour, for the floor of a coloured hole. */
export function holeSymbolTexture(colour: number, symbol: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  drawSymbol(c.getContext('2d')!, symbol, 64, 68, 92, css(colour));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
