import { expect, test } from '@playwright/test';

test.describe('tutorial slice', () => {
  test('portrait and landscape screenshots', async ({ browser }) => {
    for (const [name, viewport] of [
      ['portrait', { width: 390, height: 844 }],
      ['landscape', { width: 1280, height: 720 }],
    ] as const) {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await page.goto('./?debug');
      await expect(page.locator('.level-name')).toHaveText('Eğ');
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `e2e/__shots__/${name}.png` });
      await ctx.close();
    }
  });

  test('holding up wins level 1', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./?debug');
    await expect(page.locator('.level-name')).toHaveText('Eğ');
    await page.waitForTimeout(500);
    await page.keyboard.down('ArrowUp');
    await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.up('ArrowUp');
    await page.screenshot({ path: 'e2e/__shots__/won.png' });
  });

  test('R restarts the timer', async ({ page }) => {
    await page.goto('./?debug');
    await expect(page.locator('.level-name')).toHaveText('Eğ');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(800);
    await page.keyboard.up('ArrowUp');
    await expect(page.locator('.timer')).not.toHaveText('0:00.0');
    await page.keyboard.press('KeyR');
    await expect(page.locator('.timer')).toHaveText('0:00.0');
  });
});
