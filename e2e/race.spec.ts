import { expect, test, type Page } from '@playwright/test';

const DONE = { stars: 2, bestTimeMs: 4000, bestMoves: 2 };

/** A save with these levels finished, then a fresh load of `hash`. */
async function seeded(page: Page, ids: string[], hash = '#/', query = '') {
  await page.goto(`./${query}#/`);
  await page.evaluate((l) => {
    localStorage.setItem('tilt.progress.v1', JSON.stringify({ v: 1, levels: l }));
  }, Object.fromEntries(ids.map((id) => [id, DONE])));
  await page.goto(`./${query}${hash}`);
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
