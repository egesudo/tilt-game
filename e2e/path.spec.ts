import { expect, test } from '@playwright/test';

test('the world list shows Parkur open', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Oyna' }).click();
  await expect(page.getByRole('heading', { name: 'Dünyalar' })).toBeVisible();
  const cards = page.locator('.world-card');
  await expect(cards).toHaveCount(4);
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
