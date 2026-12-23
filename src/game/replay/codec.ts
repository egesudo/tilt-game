import type { Ghost, GhostSample } from './ghost';

/**
 * Byte layout:
 *   "TLG1" | flags (bit0 = body deflated) | meta length (uint32 LE) | meta JSON (UTF-8) | body
 * Body: per channel (tilt x, tilt y, then per ball p.xyz, q.xyzw), every sample quantised to int16,
 * stored as the zigzag varint of its second difference. Smooth motion makes those near zero, and
 * deflate squeezes the rest.
 */
const MAGIC = [0x54, 0x4c, 0x47, 0x31]; // TLG1
const SCALE_POS = 1000;
const SCALE_QUAT = 256;
const SCALE_TILT = 1000;
const I16 = 32767;

interface Meta {
  levelId: string;
  levelKey: string;
  durationMs: number;
  ballIds: string[];
  capturedAtMs: (number | null)[];
  startClockMs?: number;
  n: number;
}

const q16 = (v: number, scale: number) => Math.max(-I16, Math.min(I16, Math.round(v * scale)));

function channelScales(balls: number): number[] {
  const s = [SCALE_TILT, SCALE_TILT];
  for (let b = 0; b < balls; b++) s.push(SCALE_POS, SCALE_POS, SCALE_POS, SCALE_QUAT, SCALE_QUAT, SCALE_QUAT, SCALE_QUAT);
  return s;
}

function readChannel(s: GhostSample, c: number): number {
  if (c < 2) return s.tilt[c];
  const b = Math.floor((c - 2) / 7);
  const k = (c - 2) % 7;
  return k < 3 ? s.balls[b].p[k] : s.balls[b].q[k - 3];
}

class Writer {
  private buf = new Uint8Array(1024);
  len = 0;
  byte(v: number) {
    if (this.len === this.buf.length) {
      const next = new Uint8Array(this.buf.length * 2);
      next.set(this.buf);
      this.buf = next;
    }
    this.buf[this.len++] = v;
  }
  varint(v: number) {
    let z = v >= 0 ? v * 2 : -v * 2 - 1;
    while (z >= 0x80) {
      this.byte((z & 0x7f) | 0x80);
      z = Math.floor(z / 128);
    }
    this.byte(z);
  }
  bytes() {
    return this.buf.subarray(0, this.len);
  }
}

async function pipe(bytes: Uint8Array, stream: GenericTransformStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** `compress: false` keeps the body raw (solution ghosts: decodable where DecompressionStream is missing). */
export async function encodeGhost(g: Ghost, opts: { compress?: boolean } = {}): Promise<Uint8Array> {
  const n = g.samples.length;
  const scales = channelScales(g.ballIds.length);
  const body = new Writer();
  for (let c = 0; c < scales.length; c++) {
    let prev = 0;
    let prevD = 0;
    for (let i = 0; i < n; i++) {
      const v = q16(readChannel(g.samples[i], c), scales[c]);
      const d = v - prev;
      body.varint(d - prevD);
      prev = v;
      prevD = d;
    }
  }
  let payload: Uint8Array = body.bytes();
  let flags = 0;
  if (opts.compress !== false && typeof CompressionStream !== 'undefined') {
    payload = await pipe(payload, new CompressionStream('deflate-raw'));
    flags |= 1;
  }
  const meta: Meta = {
    levelId: g.levelId,
    levelKey: g.levelKey,
    durationMs: g.durationMs,
    ballIds: g.ballIds,
    capturedAtMs: g.capturedAtMs,
    ...(g.startClockMs !== undefined ? { startClockMs: g.startClockMs } : {}),
    n,
  };
  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  const out = new Uint8Array(9 + metaBytes.length + payload.length);
  out.set(MAGIC, 0);
  out[4] = flags;
  new DataView(out.buffer).setUint32(5, metaBytes.length, true);
  out.set(metaBytes, 9);
  out.set(payload, 9 + metaBytes.length);
  return out;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function validMeta(m: unknown): m is Meta {
  if (typeof m !== 'object' || m === null) return false;
  const o = m as Record<string, unknown>;
  if (typeof o.levelId !== 'string' || typeof o.levelKey !== 'string') return false;
  if (!isNum(o.durationMs) || o.durationMs < 0) return false;
  if (!isNum(o.n) || !Number.isInteger(o.n) || o.n < 1 || o.n > 1_000_000) return false;
  if (!Array.isArray(o.ballIds) || o.ballIds.length < 1 || !o.ballIds.every((b) => typeof b === 'string')) return false;
  if (!Array.isArray(o.capturedAtMs) || o.capturedAtMs.length !== o.ballIds.length) return false;
  if (o.startClockMs !== undefined && (!isNum(o.startClockMs) || o.startClockMs < 0)) return false;
  return o.capturedAtMs.every((t) => t === null || (isNum(t) && t >= 0));
}

/** Any malformed, truncated or foreign input gives null; never throws. */
export async function decodeGhost(bytes: Uint8Array): Promise<Ghost | null> {
  try {
    if (bytes.length < 9 || MAGIC.some((m, i) => bytes[i] !== m)) return null;
    const flags = bytes[4];
    const metaLen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(5, true);
    if (9 + metaLen > bytes.length) return null;
    const meta: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(9, 9 + metaLen)));
    if (!validMeta(meta)) return null;
    let body = bytes.subarray(9 + metaLen);
    if (flags & 1) {
      if (typeof DecompressionStream === 'undefined') return null;
      body = await pipe(body, new DecompressionStream('deflate-raw'));
    }
    const balls = meta.ballIds.length;
    const scales = channelScales(balls);
    const n = meta.n;
    const samples: GhostSample[] = Array.from({ length: n }, () => ({
      tilt: [0, 0] as [number, number],
      balls: Array.from({ length: balls }, () => ({
        p: [0, 0, 0] as [number, number, number],
        q: [0, 0, 0, 1] as [number, number, number, number],
      })),
    }));
    let at = 0;
    const varint = (): number => {
      let z = 0;
      let mul = 1;
      for (;;) {
        if (at >= body.length || mul > 2 ** 35) throw new Error('truncated');
        const b = body[at++];
        z += (b & 0x7f) * mul;
        if (b < 0x80) break;
        mul *= 128;
      }
      return z % 2 === 0 ? z / 2 : -(z + 1) / 2;
    };
    for (let c = 0; c < scales.length; c++) {
      let prev = 0;
      let prevD = 0;
      for (let i = 0; i < n; i++) {
        const d = prevD + varint();
        const v = prev + d;
        if (Math.abs(v) > I16) return null;
        prev = v;
        prevD = d;
        const x = v / scales[c];
        const s = samples[i];
        if (c < 2) s.tilt[c] = x;
        else {
          const b = Math.floor((c - 2) / 7);
          const k = (c - 2) % 7;
          if (k < 3) s.balls[b].p[k] = x;
          else s.balls[b].q[k - 3] = x;
        }
      }
    }
    if (at !== body.length) return null;
    return {
      levelId: meta.levelId,
      levelKey: meta.levelKey,
      durationMs: meta.durationMs,
      ballIds: meta.ballIds,
      capturedAtMs: meta.capturedAtMs,
      ...(meta.startClockMs !== undefined ? { startClockMs: meta.startClockMs } : {}),
      samples,
    };
  } catch {
    return null;
  }
}

export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
