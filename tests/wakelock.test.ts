import { expect, test } from 'vitest';
import { ScreenAwake } from '../src/game/wakeLock';

function fakes() {
  let requests = 0;
  const sentinels: EventTarget[] = [];
  const nav = {
    wakeLock: {
      request: async () => {
        requests++;
        const s = Object.assign(new EventTarget(), { released: false, release: async () => { s.released = true; } });
        sentinels.push(s);
        return s;
      },
    },
  };
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
  return { nav, doc, sentinels, count: () => requests };
}

test('requests a wake lock when enabled', async () => {
  const f = fakes();
  const w = new ScreenAwake(f.nav as never, f.doc as never);
  await w.enable();
  expect(f.count()).toBe(1);
  w.dispose();
});

test('re-acquires the lock when the page becomes visible again', async () => {
  const f = fakes();
  const w = new ScreenAwake(f.nav as never, f.doc as never);
  await w.enable();
  (f.sentinels[0] as unknown as { released: boolean }).released = true; // the browser drops it while hidden
  f.doc.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  expect(f.count()).toBe(2);
  w.dispose();
});

test('does nothing without the Wake Lock API', async () => {
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const w = new ScreenAwake({} as never, doc as never);
  await expect(w.enable()).resolves.toBeUndefined();
  w.dispose();
});
