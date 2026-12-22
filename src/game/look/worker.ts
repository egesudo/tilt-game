import { generateSurface, SURFACE_CHANNELS, type SurfaceKey } from './surfaces';

/** Texture worker: generates one surface per message and transfers its pixel buffers back. */
interface Request {
  id: number;
  key: SurfaceKey;
  size: number;
}
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<Request>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
ctx.onmessage = (e) => {
  const { id, key, size } = e.data;
  const set = generateSurface(key, size);
  const buffers = SURFACE_CHANNELS[key].map((c) => set[c]!.data.buffer as ArrayBuffer);
  ctx.postMessage({ id, buffers }, buffers);
};
