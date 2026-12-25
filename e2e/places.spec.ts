import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

type TiltWindow = Window & {
  __tilt?: {
    placeShown(): string | null;
    setPlace(id: string): void;
    debugMemory(): { geometries: number; textures: number };
    renderer: { platesShown(): number; setPlatesVisible(on: boolean): void; startCameraMove(r: string, reduced: boolean): void };
  };
};
const tilt = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);
const shown = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.placeShown());

test('the sky place shows on level open', async ({ page }) => {
  await page.goto('./?debug');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 15000 }).toBe('sky');
});

test('each place loads and shows', async ({ page }) => {
  await page.goto('./?debug');
  await tilt(page);
  for (const id of ['mountain', 'space', 'sky']) {
    await page.evaluate((p) => (window as unknown as TiltWindow).__tilt!.setPlace(p), id);
    await expect.poll(() => shown(page), { timeout: 20000 }).toBe(id);
  }
});

test('switching places keeps texture memory flat', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('./?debug&quality=low');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  const mem = () => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.debugMemory().textures);
  const start = await mem();
  for (let i = 0; i < 3; i++) {
    for (const id of ['mountain', 'sky']) {
      await page.evaluate((p) => (window as unknown as TiltWindow).__tilt!.setPlace(p), id);
      await expect.poll(() => shown(page), { timeout: 20000 }).toBe(id);
    }
  }
  expect(await mem()).toBeLessThanOrEqual(start + 2);
});

/** Stored progress worth `stars` stars, spread over levels other than 1-1. */
function seed(page: Page, stars: number) {
  const levels: Record<string, { stars: number; bestTimeMs: number; bestMoves: number }> = {};
  const ids = [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `w1-${String(n).padStart(2, '0')}`).concat(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `w2-${String(n).padStart(2, '0')}`),
  );
  for (let left = stars, i = 0; left > 0; i++) {
    const s = Math.min(3, left);
    levels[ids[i]] = { stars: s, bestTimeMs: 9000, bestMoves: 3 };
    left -= s;
  }
  return page.addInitScript((p) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('tilt.progress.v1', p);
      sessionStorage.setItem('seeded', '1');
    }
  }, JSON.stringify({ v: 1, levels }));
}

test('the picker shows three places and the plain backdrop, locked ones with stars to go', async ({ page }) => {
  await seed(page, 3);
  await page.goto('./?debug#/');
  await page.getByRole('button', { name: 'Mekân' }).click();
  await expect(page).toHaveURL(/#\/places$/);
  const cards = page.locator('.place-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(0)).toContainText('Bulutların üstü');
  await expect(cards.nth(1)).toContainText('12 yıldız daha');
  await expect(cards.nth(2)).toContainText('37 yıldız daha');
  // The plain backdrop is open from the start.
  await expect(cards.nth(3)).toContainText('Sade');
  await expect(cards.nth(3)).not.toHaveAttribute('aria-disabled', 'true');
});

test('picking an open place switches it and survives a reload', async ({ page }) => {
  await seed(page, 20);
  await page.goto('./?debug#/places');
  await tilt(page);
  await page.locator('.place-card', { hasText: 'Dağ başı' }).click();
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('mountain');
  await page.reload();
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('mountain');
});

test('a locked card cannot be picked', async ({ page }) => {
  await seed(page, 3);
  await page.goto('./?debug#/places');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  const space = page.locator('.place-card', { hasText: 'Uzay' });
  await expect(space).toHaveAttribute('aria-disabled', 'true');
  await space.click({ force: true }); // Playwright will not click an aria-disabled element unforced; a finger will.
  await page.waitForTimeout(1000);
  expect(await shown(page)).toBe('sky');
  expect(await page.evaluate(() => localStorage.getItem('tilt.place.v1'))).not.toBe('"space"');
});

test('crossing 15 stars celebrates and switches to the mountain', async ({ page }) => {
  await seed(page, 14);
  await page.goto('./?debug#/level/w1-01');
  await tilt(page);
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await expect(page.getByRole('status')).toHaveText('Yeni mekân: Dağ başı!');
  // Seen, not just present: nothing (the result panel) covers the line's centre.
  const onTop = await page.getByRole('status').evaluate((el) => {
    (el as HTMLElement).style.pointerEvents = 'auto'; // the hint ignores pointers; hit-testing needs them
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  });
  expect(onTop).toBe(true);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('mountain');
  expect(await page.evaluate(() => localStorage.getItem('tilt.place.v1'))).toBe('"mountain"');
});

const plates = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.renderer.platesShown());

test('each place shows both plates', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./?debug');
  await tilt(page);
  for (const id of ['mountain', 'space', 'sky']) {
    await page.evaluate((p) => (window as unknown as TiltWindow).__tilt!.setPlace(p), id);
    await expect.poll(() => shown(page), { timeout: 20000 }).toBe(id);
    await expect.poll(() => plates(page), { timeout: 30000 }).toBe(2);
  }
});

test('a missing plate keeps the panorama and no error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*_plate_*.webp', (r) => r.abort());
  await page.goto('./?debug');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 15000 }).toBe('sky');
  await page.waitForTimeout(2000);
  expect(await plates(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the plate lines up with the panorama and sharpens it', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('./?debug&quality=low#/level/w1-01');
  await tilt(page);
  // The mountain has the most fine detail to tell a sharp plate from the blurry panorama.
  await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.setPlace('mountain'));
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('mountain');
  await expect.poll(() => plates(page), { timeout: 30000 }).toBe(2);
  const shot = async (on: boolean) => {
    await page.evaluate((v) => (window as unknown as TiltWindow).__tilt!.renderer.setPlatesVisible(v), on);
    await page.waitForTimeout(600);
    const png = await page.screenshot();
    const full = await sharp(png).removeAlpha().raw().toBuffer();
    const soft = await sharp(png).removeAlpha().blur(3).raw().toBuffer();
    const small = await sharp(png).removeAlpha().resize(39, 84).raw().toBuffer();
    // Detail per 100 px band: the plate must sharpen the place wherever it shows, board or not.
    const bands: number[] = [];
    for (let y0 = 0; y0 + 100 <= 844; y0 += 100) {
      let s = 0;
      for (let i = y0 * 390 * 3; i < (y0 + 100) * 390 * 3; i++) s += Math.abs(full[i] - soft[i]);
      bands.push(s / (100 * 390 * 3));
    }
    return { small, bands };
  };
  for (const far of [false, true]) {
    if (far) {
      await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.renderer.startCameraMove('won', false));
      await page.waitForTimeout(1600);
    }
    const a = await shot(true);
    const b = await shot(false);
    let d = 0;
    for (let i = 0; i < a.small.length; i++) d += Math.abs(a.small[i] - b.small[i]);
    const view = far ? 'far' : 'play';
    const gain = Math.max(...a.bands.map((x, i) => x / b.bands[i]!));
    console.log(view, 'colour diff', (d / a.small.length).toFixed(2), 'best detail gain', gain.toFixed(2));
    expect(d / a.small.length, view).toBeLessThan(8);
    expect(gain, view).toBeGreaterThan(1.2);
  }
  await ctx.close();
});

test('the low tier with FXAA shows places in the same colours as the high tier', async ({ browser }) => {
  test.setTimeout(180_000);
  // A 1× screen: the low tier runs FXAA there, the high tier does not.
  const meanTop = async (quality: string, place: string) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`./?debug&quality=${quality}#/level/w1-01`);
    await tilt(page);
    await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
    await page.evaluate((p) => (window as unknown as TiltWindow).__tilt!.setPlace(p), place);
    await expect.poll(() => shown(page), { timeout: 20000 }).toBe(place);
    await expect.poll(() => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.renderer.platesShown()), { timeout: 30000 }).toBe(2);
    await page.evaluate('window.__tilt.renderer.setLifeVisible(false)');
    await page.waitForTimeout(2500);
    if (quality === 'low') await expect(page.locator('body')).toContainText('fxaa');
    // The backdrop above the board: plate and panorama only.
    const { data, info } = await sharp(await page.screenshot({ clip: { x: 40, y: 90, width: 310, height: 120 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 3) for (let c = 0; c < 3; c++) sum[c]! += data[i + c]!;
    await ctx.close();
    return sum.map((s) => s / (info.width * info.height));
  };
  for (const place of ['sky', 'mountain', 'space']) {
    const high = await meanTop('high', place);
    const low = await meanTop('low', place);
    console.log(place, 'backdrop mean high', high.map((x) => x.toFixed(1)).join(','), 'low', low.map((x) => x.toFixed(1)).join(','));
    for (let c = 0; c < 3; c++) expect(Math.abs(low[c]! - high[c]!), place).toBeLessThan(4);
  }
});

test('the plain backdrop shows the toy on cream, with no photo, plates or life, and survives a reload', async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, 0);
  await page.goto('./?debug#/places');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  await page.locator('.place-card', { hasText: 'Sade' }).click();
  await expect.poll(() => shown(page), { timeout: 10000 }).toBeNull();
  await expect(page.locator('.place-card', { hasText: 'Sade' })).toHaveAttribute('aria-pressed', 'true');
  const flat = async () => {
    await page.goto('./?debug#/level/w1-01');
    await tilt(page);
    await page.waitForTimeout(3000);
    expect(await shown(page)).toBeNull();
    expect(await page.evaluate('window.__tilt.renderer.platesShown()')).toBe(0);
    expect(await page.evaluate('window.__tilt.renderer.lifeLayers()')).toEqual([]);
    // The backdrop above the board is the menus' cream, #F4F1EA.
    const { data } = await sharp(await page.screenshot({ clip: { x: 40, y: 90, width: 300, height: 60 } })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 3) for (let c = 0; c < 3; c++) sum[c]! += data[i + c]!;
    const mean = sum.map((v) => v / (data.length / 3));
    [0xf4, 0xf1, 0xea].forEach((want, c) => expect(Math.abs(mean[c]! - want)).toBeLessThan(6));
  };
  await flat();
  await page.reload();
  await flat();
});
