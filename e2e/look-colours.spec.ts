import { expect, test, type Page } from '@playwright/test';
import { levelLook, CREAM } from '../src/game/look/levelLook';

type Look = { bg: string; path: string | null; moving: boolean };
type W = Window & {
  __tilt?: { debugLook(): Look; loadLevel(l: unknown, o?: unknown): void; isDemo: boolean };
  __tiltLevels?: { id: string }[];
};
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as W).__tilt);
const look = (page: Page) => page.evaluate(() => (window as unknown as W).__tilt!.debugLook());
const pageBg = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor);
const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;
const load = (page: Page, id: string, fade: boolean) =>
  page.evaluate(
    ([id, fade]) => {
      const w = window as unknown as W;
      w.__tilt!.loadLevel(w.__tiltLevels!.find((l) => l.id === id), { fade });
    },
    [id, fade] as const,
  );

async function winLevel1(page: Page) {
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
}

test('each level has its own backdrop; the menu stays cream', async ({ page }) => {
  await page.goto('./?debug#/level/w1-01');
  await ready(page);
  expect((await look(page)).bg.toUpperCase()).toBe(levelLook('w1-01').bg);
  await expect.poll(() => pageBg(page, '.play-area')).toBe(rgb(levelLook('w1-01').bg));
  await winLevel1(page);
  await page.getByRole('button', { name: 'Sonraki' }).click();
  await expect.poll(async () => (await look(page)).bg.toUpperCase(), { timeout: 1000 }).toBe(levelLook('w1-02').bg);
  await expect.poll(() => pageBg(page, '.play-area')).toBe(rgb(levelLook('w1-02').bg));
  await page.goto('./?debug');
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as W).__tilt!.isDemo)).toBe(true);
  await page.waitForTimeout(3000);
  expect((await look(page)).bg.toUpperCase()).toBe(CREAM);
  expect(await pageBg(page, '.play-area')).toBe(rgb(CREAM));
});

test('pause and settings keep the colour', async ({ page }) => {
  await page.goto('./?debug#/level/w1-01');
  await ready(page);
  await page.waitForTimeout(600);
  const before = await look(page);
  await page.getByRole('button', { name: 'Duraklat' }).click();
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page.getByRole('heading', { name: 'Duraklatıldı' })).toBeVisible();
  expect(await look(page)).toEqual({ ...before, moving: false });
});

test('a fade moves the path colour; a plain load does not', async ({ page }) => {
  await page.goto('./?debug&level=w4-01');
  await ready(page);
  await load(page, 'w4-02', true);
  const a = await look(page);
  await page.waitForTimeout(150);
  const b = await look(page);
  expect(a.moving).toBe(true);
  expect(a.path).not.toBe(b.path);
  await expect.poll(async () => (await look(page)).path, { timeout: 1200 }).toBe(levelLook('w4-02').path);
  await load(page, 'w4-03', false);
  expect(await look(page)).toEqual({ bg: CREAM, path: levelLook('w4-03').path, moving: false });
});

test('show me how keeps the level colour', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tilt.fails.v1', JSON.stringify({ 'w1-01': 6 })));
  await page.goto('./?debug#/level/w1-01');
  await ready(page);
  await page.getByRole('button', { name: 'Nasıl yapılır?' }).click();
  await page.waitForTimeout(300);
  expect((await look(page)).bg.toUpperCase()).toBe(levelLook('w1-01').bg);
});

test('3-10 to 4-1 goes to cream and shows the path at once', async ({ page }) => {
  await page.goto('./?debug&level=w3-10');
  await ready(page);
  await load(page, 'w4-01', true);
  const a = await look(page);
  expect(a.path).toBe(levelLook('w4-01').path);
  await expect.poll(async () => (await look(page)).bg.toUpperCase(), { timeout: 1000 }).toBe(CREAM);
});

test('coming back to the menu from a level shows cream at once, even when the demo cannot load', async ({ page }) => {
  await page.route('**/solutions-*.js', (r) => r.abort());
  await page.goto('./?debug#/level/w1-01');
  await ready(page);
  expect((await look(page)).bg.toUpperCase()).toBe(levelLook('w1-01').bg);
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await expect.poll(async () => (await look(page)).bg.toUpperCase(), { timeout: 1500 }).toBe(CREAM);
  expect((await look(page)).path).toBeNull();
});
