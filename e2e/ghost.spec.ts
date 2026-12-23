import { expect, test, type Page } from '@playwright/test';

type GhostInfo = { kind: 'record' | 'solution' | null; visibleBalls: number };
type TiltWindow = Window & { __tilt?: { debugGhost(): GhostInfo } };

const ghostInfo = (page: Page) => page.evaluate(() => (window as unknown as TiltWindow).__tilt!.debugGhost());
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt);

async function winLevel1(page: Page) {
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
}

async function fallInTrap(page: Page) {
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Tuzağa düştü' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
  await page.getByRole('dialog').getByRole('button', { name: 'Tekrar' }).click();
}

test('a won level comes back with its record ghost', async ({ page }) => {
  await page.goto('./?debug&level=w1-01');
  await ready(page);
  await winLevel1(page);
  await expect(page.locator('.diff')).toHaveCount(0); // first finish: nothing to compare with
  // The run is shown as the record ghost once its IndexedDB write has finished; reload only then.
  await expect.poll(async () => (await ghostInfo(page)).kind).toBe('record');
  await page.reload();
  await ready(page);
  await expect.poll(() => ghostInfo(page)).toEqual({ kind: 'record', visibleBalls: 1 });
  await winLevel1(page);
  await expect(page.locator('.diff')).toBeVisible();
});

test('the ghost setting hides the record ghost', async ({ page }) => {
  await page.goto('./?debug&level=w1-01');
  await ready(page);
  await winLevel1(page);
  await page.getByRole('dialog').getByRole('button', { name: /Baştan oyna|Tekrar/ }).click();
  await expect.poll(async () => (await ghostInfo(page)).kind).toBe('record');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByLabel('Hayalet').uncheck();
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page.getByRole('heading', { name: 'Duraklatıldı' })).toBeVisible();
  await expect.poll(async () => (await ghostInfo(page)).kind).toBe(null);
  await page.reload();
  await ready(page);
  await page.waitForTimeout(500);
  expect((await ghostInfo(page)).kind).toBe(null);
});

test('five failures offer the solution ghost', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./?debug&level=w1-03');
  await ready(page);
  const how = page.getByRole('button', { name: 'Nasıl yapılır?' });
  for (let i = 1; i <= 4; i++) await fallInTrap(page);
  await expect(how).toHaveCount(0);
  await fallInTrap(page);
  await expect(how).toBeVisible();
  await how.click();
  await expect.poll(() => ghostInfo(page)).toEqual({ kind: 'solution', visibleBalls: 1 });
  await expect(how).toHaveCount(0);
  await expect(page.locator('.gauge-ghost')).toBeVisible();
  // The solution ghost runs on the board clock, so it shows the way without waiting for a tilt:
  // it reaches the goal (about 3.2 s) and sinks.
  await expect.poll(async () => (await ghostInfo(page)).visibleBalls, { timeout: 15_000 }).toBe(0);
});

test('private mode without IndexedDB still plays', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { get: () => undefined }));
  await page.goto('./?debug&level=w1-01');
  await ready(page);
  await winLevel1(page);
  await page.waitForTimeout(300);
  expect((await ghostInfo(page)).kind).toBe(null);
  expect(errors).toEqual([]);
});
