import { expect, test, type Page } from '@playwright/test';

type TiltWindow = Window & { __tilt?: { placeShown(): string | null; setPlace(id: string): void; debugMemory(): { geometries: number; textures: number } } };
const tilt = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);
const shown = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.placeShown());

test('the sky place shows on level open', async ({ page }) => {
  await page.goto('./?debug');
  await tilt(page);
  await expect.poll(() => shown(page), { timeout: 15000 }).toBe('sky');
});
