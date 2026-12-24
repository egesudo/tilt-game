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
  await page.getByRole('button', { name: /^1-1(?!\d)/ }).click();
  await expect(page.locator('.level-name')).toHaveText('Eğ');
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await page.getByRole('button', { name: 'Seviyeler' }).click();
  await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^1-1(?!\d)/ }).getByRole('img', { name: /\/ 3 yıldız/ })).toBeVisible();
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

type SoundWindow = Window & { __tilt?: unknown; __tiltFeelLog?: string[]; __tiltAudio?: { musicOn: boolean } };
const soundReady = (page: import('@playwright/test').Page) => page.waitForFunction(() => !!(window as unknown as SoundWindow).__tilt);
const openSettings = async (page: import('@playwright/test').Page) => {
  await page.goto('./?debug');
  await soundReady(page);
  await page.evaluate(() => (location.hash = '#/settings'));
  await expect(page.getByRole('heading', { name: 'Ses', exact: true })).toBeVisible();
};

test('sound sliders save and apply', async ({ page }) => {
  await openSettings(page);
  await page.getByLabel('Müzik').fill('0');
  await page.getByRole('button', { name: 'Geri' }).click();
  await page.reload();
  await soundReady(page);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tilt.settings.v3') ?? 'null'));
  expect(saved.musicVolume).toBe(0);
  await page.locator('canvas').click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as SoundWindow).__tiltAudio!.musicOn)).toBe(false);
});

test('the vibration switch hides where vibration is missing', async ({ page, context }) => {
  await openSettings(page);
  await expect(page.getByLabel('Titreşim')).toBeVisible();
  const other = await context.newPage();
  await other.addInitScript(() => delete (Navigator.prototype as { vibrate?: unknown }).vibrate);
  await openSettings(other);
  await expect(other.getByLabel('Titreşim')).toHaveCount(0);
});

test('beating a stored time plays the record run', async ({ page }) => {
  const win = async () => {
    await page.waitForTimeout(400);
    await page.keyboard.down('ArrowUp');
    await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.up('ArrowUp');
  };
  await page.goto('./?debug&level=w1-01');
  await soundReady(page);
  await win();
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('tilt.progress.v1')!);
    p.levels['w1-01'].bestTimeMs = 999999;
    localStorage.setItem('tilt.progress.v1', JSON.stringify(p));
  });
  await page.reload();
  await soundReady(page);
  await win();
  await expect.poll(() => page.evaluate(() => (window as unknown as SoundWindow).__tiltFeelLog ?? [])).toContain('record');
});
