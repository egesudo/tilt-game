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
  const l = await level(page);
  expect(l.objects.map((o) => o.type)).toEqual(['pillar']);
});
