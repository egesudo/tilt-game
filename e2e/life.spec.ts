import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

type R = {
  lifeLayers(): string[];
  setLifeVisible(on: boolean): void;
  freezeLife(ms: number | null): void;
  boardRect(): { x: number; y: number; w: number; h: number };
};
type TiltWindow = Window & { __tilt?: { placeShown(): string | null; setPlace(id: string): void; renderer: R } };
const tilt = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);
const r = <T>(page: Page, f: (r: R) => T) => page.evaluate(`(${f.toString()})(window.__tilt.renderer)`) as Promise<T>;
const shown = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.placeShown());

for (const place of ['sky', 'mountain', 'space']) {
  test(`life never covers the board (${place})`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto('./?debug&quality=high#/level/w1-01');
    await tilt(page);
    await page.evaluate((p) => (window as unknown as TiltWindow).__tilt!.setPlace(p), place);
    await expect.poll(() => shown(page), { timeout: 20000 }).toBe(place);
    await page.waitForTimeout(2500);
    await r(page, (x) => x.freezeLife(5000));
    const rect = await r(page, (x) => x.boardRect());
    const clip = { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.w), height: Math.round(rect.h) };
    const grab = async (on: boolean) => {
      await page.evaluate(`window.__tilt.renderer.setLifeVisible(${on})`);
      await page.waitForTimeout(400);
      return sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
    };
    const a = await grab(true);
    const b = await grab(false);
    let worst = 0;
    for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i]! - b[i]!));
    // boardRect holds only the board's own pixels: life may pass behind the board, never over it.
    expect(clip.width * clip.height).toBeGreaterThan(20_000);
    expect(worst).toBeLessThanOrEqual(1);
    await ctx.close();
  });
}

test('reduced effects stop all life', async ({ page }) => {
  await page.addInitScript(() => {
    const k = 'tilt.settings.v3';
    const s = JSON.parse(localStorage.getItem(k) ?? '{}');
    localStorage.setItem(k, JSON.stringify({ ...s, reducedEffects: true }));
  });
  await page.goto('./?debug#/level/w1-01');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  expect(await r(page, (x) => x.lifeLayers())).toEqual([]);
});

test('switching places leaves no old layers', async ({ page }) => {
  await page.goto('./?debug&quality=high#/level/w1-01');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.setPlace('space'));
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('space');
  const ids = await r(page, (x) => x.lifeLayers());
  const sky = ['cloudBanks', 'veil', 'birds', 'sunGlow'];
  expect(ids.filter((i) => sky.includes(i))).toEqual([]);
});

test('the sky comes alive', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('./?debug&quality=high#/level/w1-01');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('sky');
  for (const id of ['cloudBanks', 'veil', 'birds', 'sunGlow']) expect(await r(page, (x) => x.lifeLayers())).toContain(id);
  await page.evaluate('window.__tilt.renderer.startCameraMove("won", false)');
  await page.waitForTimeout(2500);
  await expect.poll(() => page.evaluate('window.__tilt.renderer.lifeActive("cloudBanks")'), { timeout: 10000 }).toBeGreaterThan(0);
  // How much the picture changes in 1 s: with life, more than the sky's slow sway alone moves it.
  const change = async (on: boolean) => {
    await page.evaluate(`window.__tilt.renderer.setLifeVisible(${on})`);
    await page.waitForTimeout(300);
    const a = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    await page.waitForTimeout(1000);
    const b = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    let d = 0;
    for (let i = 0; i < a.length; i++) d += Math.abs(a[i]! - b[i]!);
    return d / a.length;
  };
  const still = await change(false);
  const alive = await change(true);
  console.log('change in 1 s: life off', still.toFixed(3), 'life on', alive.toFixed(3));
  expect(alive - still).toBeGreaterThan(0.5);
  await ctx.close();
});

test('a rock falls with dust', async ({ page }) => {
  await page.goto('./?debug&quality=high#/level/w1-01');
  await tilt(page);
  await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.setPlace('mountain'));
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('mountain');
  expect(await r(page, (x) => x.lifeLayers())).toEqual(expect.arrayContaining(['rocks', 'eagle', 'sway', 'cloudShadows']));
  await page.evaluate('window.__tilt.renderer.freezeLife(null); window.__tilt.renderer.triggerLife("rocks")');
  await page.waitForTimeout(1000);
  expect(await page.evaluate('window.__tilt.renderer.lifeActive("rocks")')).toBeGreaterThanOrEqual(1);
});

test('space comes alive', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('./?debug&quality=high#/level/w1-01');
  await tilt(page);
  await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.setPlace('space'));
  await expect.poll(() => shown(page), { timeout: 20000 }).toBe('space');
  expect(await r(page, (x) => x.lifeLayers())).toEqual(expect.arrayContaining(['twinkle', 'meteor', 'planet', 'asteroids']));
  await expect.poll(() => page.evaluate('window.__tilt.renderer.lifeActive("twinkle")'), { timeout: 10000 }).toBeGreaterThan(0);
  // Let the place's fade-in settle before measuring what still moves.
  await page.waitForTimeout(2500);
  const change = async (on: boolean) => {
    await page.evaluate(`window.__tilt.renderer.setLifeVisible(${on})`);
    await page.waitForTimeout(300);
    const a = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    await page.waitForTimeout(1000);
    const b = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer();
    let d = 0;
    for (let i = 0; i < a.length; i++) d += Math.abs(a[i]! - b[i]!);
    return d / a.length;
  };
  const still = await change(false);
  const alive = await change(true);
  console.log('space change in 1 s: life off', still.toFixed(3), 'life on', alive.toFixed(3));
  expect(alive).toBeGreaterThan(still + 0.02);
  await ctx.close();
});
