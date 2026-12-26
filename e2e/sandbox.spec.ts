import { expect, test, type Page } from '@playwright/test';
import type { LevelData } from '../src/game/level/schema';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

type Hook = { arm(tool: string): void; level(): LevelData; selected(): { kind: string; id: string } | null; set(l: LevelData): void };
const editor = <T>(page: Page, fn: (h: Hook) => T) =>
  page.evaluate((src) => (0, eval)(src)((window as unknown as { __tiltEditor: Hook }).__tiltEditor), `(${fn.toString()})`) as Promise<T>;
const level = (page: Page) => editor(page, (h) => h.level());

/** The app with a finished first level (so it opens on the menu), with `query` in the address. */
async function open(page: Page, query: string) {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Oyna' }).waitFor();
  await page.evaluate(() => localStorage.setItem('tilt.progress.v1', JSON.stringify({ v: 1, levels: { 'w1-01': { stars: 1, bestTimeMs: 4000, bestMoves: 2 } } })));
  await page.goto(`./${query}#/`);
  await page.getByRole('button', { name: 'Oyna' }).waitFor();
}

/** Screen point of a board point (the editor's own projection). */
const screenOf = (page: Page, p: [number, number]) =>
  page.evaluate((q) => {
    const w = window as unknown as { __tilt: { editorProjection(): { toScreen(p: [number, number]): { x: number; y: number } } } };
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    const s = w.__tilt.editorProjection().toScreen(q);
    return { x: c.left + s.x, y: c.top + s.y };
  }, p);

async function openEditor(page: Page) {
  await open(page, '?sandbox&debug');
  await page.getByRole('button', { name: 'Sandbox' }).click();
  await expect(page.locator('.editor')).toBeVisible();
  await settle(page);
}

/** Waits until the board stops moving on screen (the bars settle after fonts and layout). */
async function settle(page: Page) {
  let last = '';
  for (let i = 0; i < 40; i++) {
    const now = JSON.stringify(await screenOf(page, [0, 0]));
    if (now === last) return;
    last = now;
    await page.waitForTimeout(150);
  }
}

test('the Sandbox button shows only with ?sandbox', async ({ page }) => {
  await open(page, '');
  await expect(page.getByRole('button', { name: 'Sandbox' })).toHaveCount(0);
  await openEditor(page);
  await expect(page).toHaveURL(/#\/sandbox\/u-[a-z0-9]{8}$/);
  const l = await level(page);
  expect(l.balls).toHaveLength(1);
});

test('tap places and selects, drag moves', async ({ page }) => {
  await openEditor(page);
  await editor(page, (h) => h.arm('wall'));
  const c = await screenOf(page, [0, 0]);
  await page.touchscreen.tap(c.x, c.y);
  let l = await level(page);
  const wall = l.objects.find((o) => o.type === 'wall')!;
  expect((wall as { pos: number[] }).pos).toEqual([0, 0]);
  expect(await editor(page, (h) => h.selected())).toEqual({ kind: 'object', id: wall.id });
  await expect(page.locator('.editor .sel')).toHaveCount(1);
  // Drag with a mouse-like pointer: 2 units right.
  const to = await screenOf(page, [2, 0]);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move((c.x + to.x) / 2, c.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  l = await level(page);
  expect((l.objects.find((o) => o.id === wall.id) as { pos: number[] }).pos).toEqual([2, 0]);
});

test('the draft survives a reload', async ({ page }) => {
  await openEditor(page);
  await editor(page, (h) => h.arm('pillar'));
  const c = await screenOf(page, [2, 3]);
  await page.touchscreen.tap(c.x, c.y);
  await page.reload();
  await expect(page.locator('.editor')).toBeVisible();
  await settle(page);
  const l = await level(page);
  expect(l.objects.map((o) => o.type)).toEqual(['pillar']);
});

const tapBoard = async (page: Page, p: [number, number]) => {
  const c = await screenOf(page, p);
  await page.touchscreen.tap(c.x, c.y);
};
const openSettings = async (page: Page) => {
  await page.getByRole('button', { name: 'Bölüm ayarları' }).click();
  await expect(page.getByRole('dialog', { name: 'Bölüm ayarları' })).toBeVisible();
};

test('palette places every type', async ({ page }) => {
  await openEditor(page);
  const tools: [string, string][] = [
    ['Top ve delikler', 'Tuzak'],
    ['Duvar ve engeller', 'Duvar'], ['Duvar ve engeller', 'Blok'], ['Duvar ve engeller', 'Direk'], ['Duvar ve engeller', 'Tampon'], ['Duvar ve engeller', 'Rampa'],
    ['Zeminler', 'Zemin'], ['Zeminler', 'Hızlandırıcı'], ['Zeminler', 'Tepe'], ['Zeminler', 'Kontrol noktası'],
    ['Hareketliler', 'Hareketli'], ['Hareketliler', 'Döner'],
  ];
  const spots: [number, number][] = [[-3, 6], [-3, 3], [3, 3], [-3, 0], [3, 0], [-3, -3], [3, -3], [3, 6.5], [-2.5, -6.5], [2.5, -6.5], [0, 1], [0, -1.5]];
  for (let i = 0; i < tools.length; i++) {
    const [group, name] = tools[i]!;
    const before = (await level(page)).objects.length + (await level(page)).holes.length;
    await page.getByRole('tab', { name: group }).click();
    await page.getByRole('button', { name, exact: true }).click();
    await tapBoard(page, spots[i]!);
    const l = await level(page);
    expect(l.objects.length + l.holes.length, name).toBe(before + 1);
    await page.getByRole('button', { name: 'Seçimi kaldır' }).click();
  }
  await expect(page.locator('.editor-issues')).toHaveCount(0);
});

test('Parkur tools only on a path floor', async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole('tab', { name: 'Parkur' })).toHaveCount(0);
  await openSettings(page);
  await page.getByRole('radio', { name: 'Parkur' }).check();
  await page.getByRole('button', { name: 'Kapat' }).click();
  await expect(page.getByRole('tab', { name: 'Parkur' })).toBeVisible();
  await page.getByRole('tab', { name: 'Parkur' }).click();
  await expect(page.getByRole('button', { name: 'Yol', exact: true })).toBeVisible();
  const l = await level(page);
  expect(l.board.floor).toBe('path');
  await expect(page.locator('.editor-issues')).toHaveCount(0);
});

test('rotate and delete', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Duvar', exact: true }).click();
  await tapBoard(page, [0, 0]);
  await page.getByRole('button', { name: '15° sola' }).click();
  await page.getByRole('button', { name: '15° sola' }).click();
  const wall = () => level(page).then((l) => l.objects.find((o) => o.type === 'wall') as { rotDeg: number } | undefined);
  expect((await wall())!.rotDeg).toBe(30);
  await page.getByRole('button', { name: 'Sil' }).click();
  expect(await wall()).toBeUndefined();
  await page.getByRole('button', { name: 'Geri al' }).click();
  expect((await wall())!.rotDeg).toBe(30);
});

test('properties change only the selected item', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Blok', exact: true }).click();
  await tapBoard(page, [2, 0]);
  await page.getByRole('button', { name: 'Yükseklik artır' }).click();
  const block = (await level(page)).objects.find((o) => o.type === 'block') as { height: number };
  expect(block.height).toBeCloseTo(0.9);
  await page.getByRole('radio', { name: 'Lastik' }).check();
  expect(((await level(page)).objects.find((o) => o.type === 'block') as { material?: string }).material).toBe('rubber');
});

test('undo clears a vanished selection', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Direk', exact: true }).click();
  await tapBoard(page, [2, 2]);
  expect(await editor(page, (h) => h.selected())).not.toBeNull();
  await page.getByRole('button', { name: 'Geri al' }).click();
  expect((await level(page)).objects).toEqual([]);
  expect(await editor(page, (h) => h.selected())).toBeNull();
  await expect(page.locator('.editor .handle')).toHaveCount(0);
});

test('tapping an error selects its item', async ({ page }) => {
  await openEditor(page);
  await editor(page, (h) => {
    const l = h.level();
    h.set({ ...l, holes: l.holes.map((x) => ({ ...x, pos: [0, 9.5] as [number, number] })) });
  });
  await page.locator('.editor-issues').click();
  await expect(page.getByRole('dialog', { name: 'Sorunlar' })).toBeVisible();
  await page.getByRole('button', { name: /Hedef.*Tahtanın dışında/ }).click();
  expect(await editor(page, (h) => h.selected())).toEqual({ kind: 'hole', id: 'g1' });
});

test('Yeni bölüm resets after confirming', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Duvar', exact: true }).click();
  await tapBoard(page, [0, 0]);
  await openSettings(page);
  await page.getByRole('button', { name: 'Yeni bölüm' }).click();
  await page.getByRole('button', { name: 'Evet, yeni bölüm' }).click();
  const l = await level(page);
  expect(l.objects).toEqual([]);
  expect(l.balls).toHaveLength(1);
  expect(l.holes).toHaveLength(1);
});

test('rebuild time', async ({ page }) => {
  await openEditor(page);
  const time = (n: number) => page.evaluate((n) => {
    const w = window as unknown as { __tilt: { showEditor(l: unknown, v: unknown): void }; __tiltEditor: { level(): { objects: unknown[] } } };
    const base = w.__tiltEditor.level();
    const objects = [];
    for (let i = 0; i < n; i++) {
      const x = -4 + (i % 9);
      const y = -7 + Math.floor(i / 9);
      objects.push(i % 3 === 0 ? { id: `z${i}`, type: 'zone', material: 'sand', pos: [x, y], size: [0.8, 0.8], rotDeg: 0 }
        : i % 3 === 1 ? { id: `p${i}`, type: 'pillar', pos: [x, y], radius: 0.3 }
        : { id: `w${i}`, type: 'wall', pos: [x, y], size: [0.8, 0.2], rotDeg: 0 });
    }
    const big = { ...base, objects };
    w.__tilt.showEditor(big, { center: [0, 0], zoom: 1 });
    const t0 = performance.now();
    w.__tilt.showEditor(big, { center: [0, 0], zoom: 1 });
    return performance.now() - t0;
  }, n);
  // A busy level (40 pieces) redraws within 100 ms of the finger lifting; the full 120 is only logged
  // (software GL in CI: about 130 ms), and checked by hand at the phone test.
  const busy = await time(40);
  console.log(`rebuild 40: ${busy.toFixed(1)} ms, 117: ${(await time(117)).toFixed(1)} ms`);
  expect(busy).toBeLessThan(100);
});

test('a corrupt draft opens a fresh level', async ({ page }) => {
  await open(page, '?sandbox&debug');
  await page.evaluate(() => {
    const l = { schemaVersion: 1, id: 'u-broken01', name: { tr: 'X', en: 'X' }, board: { width: 10, depth: 14, wallHeight: 0.6, maxTiltDeg: 45 }, balls: [{ id: 'b1' }], holes: [{ id: 'g1', kind: 'goal', pos: [0, 5], radius: 0.6 }], objects: [], goal: { type: 'allBallsIn' } };
    localStorage.setItem('tilt.sandbox.draft.v1', JSON.stringify(l));
  });
  await page.getByRole('button', { name: 'Sandbox' }).click();
  await expect(page.locator('.editor')).toBeVisible();
  expect((await level(page)).balls[0]!.pos).toHaveLength(2);
});

test('a pinch that starts as a drag on an item leaves it unselected and in place', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Duvar', exact: true }).click();
  await tapBoard(page, [0, 0]);
  await page.getByRole('button', { name: 'Seçimi kaldır' }).click();
  const a = await screenOf(page, [0, 0]);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: { x: number; y: number; id: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id })) });
  await touch('touchStart', [{ ...a, id: 1 }]);
  await touch('touchMove', [{ x: a.x + 30, y: a.y, id: 1 }]);
  await touch('touchStart', [{ x: a.x + 30, y: a.y, id: 1 }, { x: a.x + 30, y: a.y + 120, id: 2 }]);
  await touch('touchMove', [{ x: a.x + 30, y: a.y - 20, id: 1 }, { x: a.x + 30, y: a.y + 160, id: 2 }]);
  await touch('touchEnd', []);
  expect(await editor(page, (h) => h.selected())).toBeNull();
  expect(((await level(page)).objects[0] as { pos: number[] }).pos).toEqual([0, 0]);
});

test('the overlay follows the board when the screen changes size', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('tab', { name: 'Duvar ve engeller' }).click();
  await page.getByRole('button', { name: 'Direk', exact: true }).click();
  await tapBoard(page, [0, 0]);
  await page.setViewportSize({ width: 600, height: 700 });
  await page.waitForTimeout(600);
  const box = (await page.locator('.editor .sel').boundingBox())!;
  const c = await screenOf(page, [0, 0]);
  expect(Math.abs(box.x + box.width / 2 - c.x)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - c.y)).toBeLessThan(2);
});
