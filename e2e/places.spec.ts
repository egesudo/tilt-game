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
