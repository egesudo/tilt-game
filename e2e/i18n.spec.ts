import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('an English phone gets English', async ({ page }) => {
  await page.goto('./?debug');
  await expect(page.locator('.level-name')).toHaveText('Tilt');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Great!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
