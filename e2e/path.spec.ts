import { expect, test } from '@playwright/test';

test('the world list shows Parkur open', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Dünyalar' })).toBeVisible();
  const cards = page.locator('.world-card');
  await expect(cards).toHaveCount(5);
  const parkur = cards.nth(3);
  await expect(parkur).toContainText('Parkur');
  await expect(parkur).not.toHaveAttribute('aria-disabled', 'true');
  await expect(cards.nth(1)).toHaveAttribute('aria-disabled', 'true');
  await parkur.click();
  await expect(page.getByRole('heading', { name: 'Parkur' })).toBeVisible();
  const tiles = page.locator('.level-tile');
  await expect(tiles).toHaveCount(10);
  await expect(tiles.first()).not.toHaveAttribute('aria-disabled', 'true');
  await expect(tiles.nth(1)).toHaveAttribute('aria-disabled', 'true');
  await tiles.first().click();
  await expect(page.locator('.level-code')).toHaveText('4-1');
  await expect(page.locator('.level-name')).toHaveText('İlk adım');
});

type Ball = { id: string; y: number; fell: boolean; visible: boolean };
type PathWindow = Window & { __tilt?: { debugBalls(): Ball[]; pause(): void; resume(): void; renderer: { boardParts(): string[] } } };
const balls = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as PathWindow).__tilt!.debugBalls());
const ready = (page: import('@playwright/test').Page) => page.waitForFunction(() => !!(window as unknown as PathWindow).__tilt);

test('a path level draws no tray', async ({ page }) => {
  await page.goto('./?debug&level=w4-03');
  await ready(page);
  const read = () => page.evaluate(() => (window as unknown as PathWindow).__tilt!.renderer.boardParts());
  await expect.poll(async () => (await read()).length).toBeGreaterThan(0);
  const parts = await read();
  expect(parts).not.toContain('rim');
  expect(parts).not.toContain('tray');
  expect(parts).not.toContain('felt');
  expect(parts.filter((p) => p === 'path')).toHaveLength(5);
});

test('falling off shows the fall, then the failed panel', async ({ page }) => {
  await page.goto('./?debug#/level/w4-01');
  await ready(page);
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await balls(page))[0]!.y, { timeout: 6000 }).toBeLessThan(0);
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toBeVisible({ timeout: 3000 });
  await page.keyboard.up('ArrowRight');
  expect((await balls(page))[0]).toMatchObject({ fell: true, visible: false });
  await page.getByRole('dialog').getByRole('button', { name: 'Tekrar' }).click();
  await expect.poll(async () => (await balls(page))[0]).toMatchObject({ fell: false, visible: true });
  expect((await balls(page))[0]!.y).toBeGreaterThan(0);
});

test('pausing mid-fall fails once', async ({ page }) => {
  await page.goto('./?debug#/level/w4-01');
  await ready(page);
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight');
  // Pause in the same frame the ball is seen below the path, so the fall is caught mid-air.
  await page.waitForFunction(() => {
    const g = (window as unknown as PathWindow).__tilt!;
    if (g.debugBalls()[0]!.y >= -0.3) return false;
    g.pause();
    return true;
  });
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(2000);
  expect((await balls(page))[0]!.fell).toBe(false);
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toHaveCount(0);
  await page.evaluate(() => (window as unknown as PathWindow).__tilt!.resume());
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toBeVisible({ timeout: 3000 });
  await page.waitForTimeout(1500);
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toHaveCount(1);
  const fails = await page.evaluate(() => JSON.parse(localStorage.getItem('tilt.fails.v1') ?? '{}') as Record<string, number>);
  expect(fails['w4-01']).toBe(1);
});

test('Parkur 2 is locked until Parkur is finished', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Oyna' }).click();
  const cards = page.locator('.world-card');
  await expect(cards).toHaveCount(5);
  await expect(cards.nth(4)).toContainText('Parkur 2');
  await expect(cards.nth(4)).toHaveAttribute('aria-disabled', 'true');
  const levels = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`w4-${String(i + 1).padStart(2, '0')}`, { stars: 1, bestTimeMs: 9000, bestMoves: 3 }]));
  await page.evaluate((l) => localStorage.setItem('tilt.progress.v1', JSON.stringify({ v: 1, levels: l })), levels);
  await page.goto('./#/');
  await page.reload();
  await page.getByRole('button', { name: 'Oyna' }).click();
  await expect(cards.nth(4)).not.toHaveAttribute('aria-disabled', 'true');
  await cards.nth(4).click();
  await expect(page.getByRole('heading', { name: 'Parkur 2' })).toBeVisible();
  const tiles = page.locator('.level-tile');
  await expect(tiles).toHaveCount(10);
  await expect(tiles.first()).not.toHaveAttribute('aria-disabled', 'true');
  await expect(tiles.nth(1)).toHaveAttribute('aria-disabled', 'true');
});

test('in 5-7 the moving block can push the ball off the path, and that fails the run', async ({ page }) => {
  await page.goto('./?debug&level=w5-07');
  await ready(page);
  await expect(page.locator('.level-code')).toHaveText('5-7');
  // Stand the ball on the crossing, in the block's lane, and keep the board flat.
  await page.evaluate(() => {
    const w = window as unknown as { __tilt: { loadLevel(l: unknown): void }; __tiltLevels: { id: string; balls: { pos: number[] }[] }[] };
    const l = structuredClone(w.__tiltLevels.find((x) => x.id === 'w5-07')!);
    l.balls[0]!.pos = [2.8, 0];
    w.__tilt.loadLevel(l);
  });
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toBeVisible({ timeout: 15000 });
});
