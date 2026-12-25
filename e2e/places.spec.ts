import { expect, test, type Page } from '@playwright/test';

type TiltWindow = Window & { __tilt?: { placeShown(): string | null; setPlace(id: string): void; debugMemory(): { geometries: number; textures: number } } };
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

test('the picker shows three places, locked ones with stars to go', async ({ page }) => {
  await seed(page, 3);
  await page.goto('./?debug#/');
  await page.getByRole('button', { name: 'Mekân' }).click();
  await expect(page).toHaveURL(/#\/places$/);
  const cards = page.locator('.place-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText('Bulutların üstü');
  await expect(cards.nth(1)).toContainText('12 yıldız daha');
  await expect(cards.nth(2)).toContainText('37 yıldız daha');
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
