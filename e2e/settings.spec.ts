import { expect, test, type Page } from '@playwright/test';

type TiltWindow = Window & {
  __tilt?: { hud: { timeMs: { value: number }; quality: { value: { tier: string } } } };
};
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);
const timeMs = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.hud.timeMs.value);

async function startAndPause(page: Page) {
  await page.goto('./?debug');
  await ready(page);
  await expect(page.locator('.level-name')).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
}

test('settings from the pause menu return to the same paused run', async ({ page }) => {
  await startAndPause(page);
  const timer = await page.locator('.timer').textContent();
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await expect(page.getByRole('heading', { name: 'Ayarlar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kalibre et' })).toBeVisible();
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page.getByRole('heading', { name: 'Duraklatıldı' })).toBeVisible();
  await expect(page.locator('.timer')).toHaveText(timer!);
});

test('settings from the menu hide calibration', async ({ page }) => {
  await page.goto('./?debug#/');
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await expect(page.getByRole('heading', { name: 'Ayarlar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kalibre et' })).toHaveCount(0);
  await expect(page.getByText('Kalibrasyon her seviyenin başında kendiliğinden yapılır.')).toBeVisible();
});

test('switching to English updates everything at once', async ({ page }) => {
  await startAndPause(page);
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.locator('.level-name')).toHaveText('Tilt');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.locator('.level-name')).toHaveText('Tilt');
});

test('reduced effects still the menu demo and pick the low tier', async ({ page }) => {
  await page.goto('./?debug#/');
  await ready(page);
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByLabel('Azaltılmış efekt').check();
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await page.waitForTimeout(500);
  expect(await timeMs(page)).toBe(0);
  await page.waitForTimeout(1500);
  expect(await timeMs(page)).toBe(0);
  expect(await page.evaluate(() => (window as unknown as TiltWindow).__tilt!.hud.quality.value.tier)).toBe('low');
  await expect(page.locator('html')).toHaveAttribute('data-reduced', '');
});

test('Çık and Seviyeler lead to the level grid', async ({ page }) => {
  await startAndPause(page);
  await page.getByRole('button', { name: 'Çık' }).click();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await page.getByRole('button', { name: /1-1/ }).click();
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Seviyeler' }).click();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await expect(page.getByRole('button', { name: /1-1/ }).getByRole('img', { name: /\/ 3 yıldız/ })).toBeVisible();
});

test('the keyboard reaches the menu', async ({ page }) => {
  await page.goto('./?debug#/');
  const play = page.getByRole('button', { name: 'Oyna' });
  await expect(play).toBeVisible();
  for (let i = 0; i < 5 && !(await play.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(play).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Dünyalar' })).toBeVisible();
});
