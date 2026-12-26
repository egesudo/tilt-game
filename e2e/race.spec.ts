import { expect, test, type Page } from '@playwright/test';

const DONE = { stars: 2, bestTimeMs: 4000, bestMoves: 2 };

/** A save with these levels finished, then a fresh load of `hash`. */
async function seeded(page: Page, ids: string[], hash = '#/', query = '') {
  await page.goto(`./${query}#/`);
  // The app rewrites the hash once on boot: let it, then change it.
  await page.getByRole('button', { name: 'Oyna' }).waitFor();
  await page.evaluate((l) => {
    localStorage.setItem('tilt.progress.v1', JSON.stringify({ v: 1, levels: l }));
  }, Object.fromEntries(ids.map((id) => [id, DONE])));
  // A hash-only page.goto does not navigate when the query holds '&'; set the hash in the page.
  await page.evaluate((h) => (location.hash = h), hash);
  await page.reload();
}

test('a level you have not finished cannot be raced', async ({ page }) => {
  await seeded(page, ['w1-01']);
  await page.getByRole('button', { name: 'Yarış' }).click();
  await expect(page.getByRole('heading', { name: 'Yarış' })).toBeVisible();
  for (const d of ['Kolay', 'Orta', 'Zor']) await expect(page.getByRole('button', { name: d })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kolay' })).toHaveAttribute('aria-pressed', 'true');
  const tiles = page.locator('.level-tile');
  await expect(tiles.nth(0)).not.toHaveAttribute('aria-disabled', 'true');
  await expect(tiles.nth(1)).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('tab', { name: 'Parkur', exact: true }).click();
  await expect(page.getByText('Yalnız bitirdiğin bölümlerde yarışabilirsin.')).toBeVisible();
  // A hash for a level not finished lands on the race list.
  await page.goto('./#/race/w1-05');
  await expect(page.getByRole('heading', { name: 'Yarış' })).toBeVisible();
});

type Race = { phase: string; clockMs: number; finishMs: number | null } | null;
const race = (page: Page) => page.evaluate(() => (window as unknown as { __tilt: { debugRace(): Race } }).__tilt.debugRace());
const phase = async (page: Page) => (await race(page))?.phase ?? null;
const store = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

/** Opens a race on `id` with the given difficulty picked in the race list. */
async function openRace(page: Page, id: string, difficulty: string, done = [id]) {
  await seeded(page, done, '#/race', '?debug&raceSeed=1');
  await page.getByRole('button', { name: difficulty }).click();
  const world = Number(id[1]);
  if (world > 1) await page.getByRole('tab').nth(world - 1).click();
  await page.locator('.level-tile').nth(Number(id.slice(3)) - 1).click();
}

test('the ball holds still through the countdown', async ({ page }) => {
  await openRace(page, 'w1-01', 'Kolay');
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('countdown');
  const y0 = await page.evaluate(() => (window as unknown as { __tilt: { debugBalls(): { y: number }[] } }).__tilt.debugBalls()[0]!.y);
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('.race-count')).toBeVisible();
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => {
    const g = (window as unknown as { __tilt: { debugBalls(): { y: number }[]; hud: { moves: { value: number }; timeMs: { value: number } } } }).__tilt;
    return { y: g.debugBalls()[0]!.y, moves: g.hud.moves.value, timeMs: g.hud.timeMs.value };
  });
  await page.keyboard.up('ArrowUp');
  expect(Math.abs(after.y - y0)).toBeLessThan(0.01);
  expect(after.moves).toBe(0);
  expect(after.timeMs).toBe(0);
});

test('beating the easy rival on 1-1 gives bronze, and it stays after a reload', async ({ page }) => {
  await openRace(page, 'w1-01', 'Kolay');
  const progress = await store(page, 'tilt.progress.v1');
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe('running');
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Kazandın!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await expect(page.getByText('Yeni kupa: Bronz kupa')).toBeVisible();
  expect(await store(page, 'tilt.progress.v1')).toBe(progress);
  await page.getByRole('button', { name: 'Seviyeler' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Yarış' })).toBeVisible();
  await expect(page.locator('.level-tile').nth(0).locator('.trophy-bronze')).toBeVisible();
});

test('waiting out the hard rival shows that it won, with no trophy', async ({ page }) => {
  await openRace(page, 'w1-01', 'Zor');
  await expect(page.getByRole('heading', { name: /^Rakip kazandı/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Yeni kupa/)).toHaveCount(0);
  const saved = JSON.parse((await store(page, 'tilt.race.v1')) ?? '{"best":{}}') as { best: Record<string, string> };
  expect(saved.best['w1-01']).toBeUndefined();
});

test('the rival ghost is on the board', async ({ page }) => {
  await openRace(page, 'w1-01', 'Orta');
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe('running');
  expect(await page.evaluate(() => (window as unknown as { __tilt: { ghostKind: string | null } }).__tilt.ghostKind)).toBe('race');
  expect((await race(page))!.finishMs).toBeGreaterThan(0);
  await expect(page.locator('.race-rival')).toContainText('Rakip · Orta');
});

test('falling off in a race restarts at once and costs nothing', async ({ page }) => {
  await openRace(page, 'w4-01', 'Kolay');
  const fails = await store(page, 'tilt.fails.v1');
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe('running');
  const ballY = () => page.evaluate(() => (window as unknown as { __tilt: { debugBalls(): { y: number }[] } }).__tilt.debugBalls()[0]!.y);
  await page.keyboard.down('ArrowRight');
  await expect.poll(ballY, { timeout: 10_000 }).toBeLessThan(0);
  await page.keyboard.up('ArrowRight');
  const c0 = (await race(page))!.clockMs;
  await expect.poll(ballY, { timeout: 2_000 }).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: 'Yoldan düştü' })).toHaveCount(0);
  expect((await race(page))!.clockMs).toBeGreaterThan(c0);
  expect(await phase(page)).toBe('running');
  expect(await store(page, 'tilt.fails.v1')).toBe(fails);
});

test('pause freezes the race clock', async ({ page }) => {
  await openRace(page, 'w1-01', 'Kolay');
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe('running');
  await page.evaluate(() => (window as unknown as { __tilt: { pause(): void } }).__tilt.pause());
  const a = (await race(page))!.clockMs;
  await page.waitForTimeout(1000);
  expect((await race(page))!.clockMs).toBe(a);
  await expect(page.getByRole('button', { name: 'Ayarlar' })).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __tilt: { resume(): void } }).__tilt.resume());
  await expect.poll(async () => (await race(page))!.clockMs).toBeGreaterThan(a);
});

test('leaving while the rival is being prepared leaves no race ghost behind', async ({ page }) => {
  await openRace(page, 'w1-01', 'Kolay');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Yarış' })).toBeVisible();
  await page.goto('./?debug&raceSeed=1#/level/w1-01');
  await page.waitForTimeout(1500);
  const g = await page.evaluate(() => {
    const t = (window as unknown as { __tilt: { ghostKind: string | null; debugRace(): unknown } }).__tilt;
    return { kind: t.ghostKind, race: t.debugRace() };
  });
  expect(g.kind).not.toBe('race');
  expect(g.race).toBeNull();
});

test('without the rival data the race says so and offers a way out', async ({ page }) => {
  await page.route('**/solutions-*.js', (r) => r.abort());
  await openRace(page, 'w1-01', 'Kolay');
  await expect(page.getByRole('heading', { name: 'Rakip hazırlanamadı' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Rakip hazırlanıyor')).toHaveCount(0);
  await page.getByRole('button', { name: 'Seviyeler' }).click();
  await expect(page.getByRole('heading', { name: 'Yarış' })).toBeVisible();
});

test.describe('on a phone that asks for motion', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('the motion card holds the race until it is answered', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { DeviceOrientationEvent: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent.requestPermission = async () => 'granted';
    });
    await openRace(page, 'w1-01', 'Kolay');
    await expect(page.getByRole('button', { name: 'Hareket kontrolünü aç' })).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(5000);
    const held = await race(page);
    expect(held!.clockMs).toBe(0);
    expect(held!.phase === 'intro' || held!.phase === 'countdown').toBe(true);
    await expect(page.locator('.race-count')).toHaveCount(held!.phase === 'countdown' ? 1 : 0);
    await page.getByRole('button', { name: 'Dokunmatikle oyna' }).click();
    await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('running');
  });
});
