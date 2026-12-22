import * as THREE from 'three';
import type { ZoneMaterial } from '../level/schema';

/** Canvas-drawn patterns (browser only). Each call returns a texture the caller owns. */
function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const ZONE_BG: Record<ZoneMaterial, string> = { ice: '#DCEFF7', sand: '#EAD9B5', rubber: '#E9B8C8' };

/** Spec 6.1: every floor zone is told apart by pattern as well as colour. */
export function zoneTexture(m: ZoneMaterial): THREE.CanvasTexture {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = ZONE_BG[m];
    g.fillRect(0, 0, s, s);
    if (m === 'ice') {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      for (let k = -s; k < s; k += 32) {
        g.beginPath();
        g.moveTo(k, s);
        g.lineTo(k + s, 0);
        g.stroke();
      }
    } else if (m === 'sand') {
      g.fillStyle = 'rgba(150,115,60,0.35)';
      for (let y = 8; y < s; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < s; x += 16) {
        g.beginPath();
        g.arc(x, y, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.strokeStyle = 'rgba(160,70,100,0.3)';
      g.lineWidth = 2;
      for (let k = 0; k <= s; k += 21.33) {
        g.beginPath(); g.moveTo(k, 0); g.lineTo(k, s); g.stroke();
        g.beginPath(); g.moveTo(0, k); g.lineTo(s, k); g.stroke();
      }
    }
  });
}

/** White chevrons on coral, pointing toward +v (the booster's push direction). */
export function chevronTexture(): THREE.CanvasTexture {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = '#FF6B5B';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const y of [s * 0.3, s * 0.8]) {
      g.beginPath();
      g.moveTo(s * 0.2, y);
      g.lineTo(s * 0.5, y - s * 0.22);
      g.lineTo(s * 0.8, y);
      g.stroke();
    }
  });
}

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
