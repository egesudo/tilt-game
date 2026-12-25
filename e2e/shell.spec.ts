import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type TiltWindow = Window & {
  __tilt?: {
    isDemo: boolean;
    hud: { status: { value: string }; timeMs: { value: number } };
    debugMemory(): { geometries: number; textures: number };
  };
  __mark?: number;
};

const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);
const hud = (page: Page) =>
  page.evaluate(() => {
    const g = (window as unknown as TiltWindow).__tilt!;
    return { status: g.hud.status.value, timeMs: g.hud.timeMs.value, demo: g.isDemo };
  });
const stored = (page: Page) =>
  page.evaluate(() => ({ progress: localStorage.getItem('tilt.progress.v1'), fails: localStorage.getItem('tilt.fails.v1') }));

async function winLevel1(page: Page) {
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
}

test('first open goes straight to level 1', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  expect(page.url()).toMatch(/#\/level\/w1-01$/);
});

test('after a finished level the app opens to the menu', async ({ page }) => {
  await page.goto('./?debug');
  await ready(page);
  await winLevel1(page);
  await page.goto('./?debug');
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await expect.poll(async () => (await hud(page)).demo).toBe(true);
});

test('menu to level by taps, then back climbs one screen at a time', async ({ page }) => {
  await page.goto('./?debug');
  await ready(page);
  await winLevel1(page);
  await page.goto('./?debug#/');
  await page.evaluate(() => ((window as unknown as TiltWindow).__mark = 1));
  await page.getByRole('button', { name: 'Oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Dünyalar' })).toBeVisible();
  await page.getByRole('button', { name: /Başlangıç/ }).click();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await page.getByRole('button', { name: /1-2/ }).click();
  await expect(page.locator('.level-name')).toHaveText('Yavaş gir');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Dünyalar' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as TiltWindow).__mark)).toBe(1);
});

test('first open seeds the way back', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
});

test('a locked level link opens its world grid', async ({ page }) => {
  await page.goto('./?debug#/level/w1-03');
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await expect(page.getByRole('button', { name: /1-3/ })).toHaveAttribute('aria-disabled', 'true');
});

test('the menu demo plays and wins without touching progress', async ({ page }) => {
  await page.goto('./?debug#/');
  await ready(page);
  await expect.poll(async () => (await hud(page)).status, { timeout: 15_000 }).toBe('won');
  expect(await stored(page)).toEqual({ progress: null, fails: null });
});

test('back in the middle of a run', async ({ page }) => {
  await page.goto('./?debug');
  await ready(page);
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(400);
  await page.goBack();
  await page.keyboard.up('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  const a = (await hud(page)).timeMs;
  await page.waitForTimeout(600);
  expect((await hud(page)).timeMs).toBe(a);
  await page.waitForTimeout(3000);
  expect(await stored(page)).toEqual({ progress: null, fails: null });
});

test('memory stays flat over menu and level round trips', async ({ page }) => {
  await page.goto('./?debug&quality=low');
  await ready(page);
  const round = () =>
    page.evaluate(async () => {
      const w = window as unknown as TiltWindow;
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (let i = 0; i < 10; i++) {
        location.hash = '#/';
        await new Promise((r) => setTimeout(r, 120));
        await frame();
        location.hash = '#/level/w1-01';
        await frame();
        await frame();
      }
      await new Promise((r) => setTimeout(r, 300));
      return w.__tilt!.debugMemory();
    });
  const first = await round();
  const second = await round();
  expect(first.geometries).toBeGreaterThan(0);
  expect(second).toEqual(first);
});

test('a reload does not seed the history again', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  const before = await page.evaluate(() => history.length);
  await page.reload();
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  expect(await page.evaluate(() => history.length)).toBe(before);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
});

test('blocked site storage still opens level 1', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto('./?debug');
  await expect(page.locator('.level-name')).toHaveText('Eğ');
});

test('next from the last level of a world lands in the next world', async ({ page }) => {
  const sols = JSON.parse(readFileSync('src/levels/solutions.json', 'utf8')) as Record<string, { keys: number[][] }>;
  const ids = Array.from({ length: 10 }, (_, i) => `w1-${String(i + 1).padStart(2, '0')}`);
  const done = Object.fromEntries(ids.slice(0, 9).map((id) => [id, { stars: 1, bestTimeMs: 9000, bestMoves: 3 }]));
  await page.addInitScript((p) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tilt.progress.v1', p);
      sessionStorage.setItem('seeded', '1');
    }
  }, JSON.stringify({ v: 1, levels: done }));
  await page.goto('./?debug#/level/w1-10');
  await ready(page);
  await expect(page.locator('.level-name')).toHaveText('Büyük labirent');
  // The bot's solution as autopilot: a sure win of the peak.
  await page.evaluate((keys) => {
    const w = window as unknown as { __tilt: { loadLevel(l: unknown, o: unknown): void }; __tiltLevels: { id: string }[] };
    w.__tilt.loadLevel(w.__tiltLevels.find((l) => l.id === 'w1-10'), { autopilot: keys });
  }, sols['w1-10'].keys);
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Sonraki' }).click();
  await expect(page.locator('.level-name')).toHaveText('Zıplatan');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Hareket' })).toBeVisible();
});

test('the menu has no place button, and an old saved place is cleared', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tilt.progress.v1', JSON.stringify({ v: 1, levels: { 'w1-01': { stars: 3, bestTimeMs: 3000, bestMoves: 1 } } }));
    localStorage.setItem('tilt.place.v1', '"space"');
  });
  await page.goto('./?debug');
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mekân/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('tilt.place.v1'))).toBeNull();
});
