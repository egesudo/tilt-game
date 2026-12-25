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

  test('menu and grid screenshots', async ({ browser }) => {
    for (const [name, viewport] of [
      ['portrait', { width: 390, height: 844 }],
      ['landscape', { width: 1280, height: 720 }],
    ] as const) {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
      const page = await ctx.newPage();
      await page.goto('./?debug');
      await expect(page.locator('.level-name')).toHaveText('Eğ');
      await page.waitForTimeout(400);
      await page.keyboard.down('ArrowUp');
      await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
      await page.keyboard.up('ArrowUp');
      await page.goto('./?debug#/');
      await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `e2e/__shots__/menu-${name}.png` });
      await page.goto('./?debug#/world/1');
      await expect(page.getByRole('heading', { name: 'Başlangıç' })).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `e2e/__shots__/grid-${name}.png` });
      await ctx.close();
    }
  });

  test('wide screens show the goal panel; phones do not', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('./?debug');
    await expect(page.getByText('Topu deliğe sok')).toBeVisible();
    await expect(page.locator('.bar.bottom').getByRole('button', { name: 'Tekrar' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText('Topu deliğe sok')).toBeHidden();
    await expect(page.locator('.bar.bottom').getByRole('button', { name: 'Tekrar' })).toBeHidden();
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
    // The keyboard tilt eases back after the key is released; a restart while the board is still
    // tilted starts the next run at once, so wait until it is level.
    await page.waitForFunction(() => (window as unknown as { __tilt: { hud: { tiltDeg: { value: { total: number } } } } }).__tilt.hud.tiltDeg.value.total < 0.5);
    await page.keyboard.press('KeyR');
    await expect(page.locator('.timer')).toHaveText('0:00.0');
  });

  test('portrait HUD stays on screen below the board', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./');
    const moves = page.locator('.moves');
    await expect(moves).toBeVisible();
    await page.waitForTimeout(500);
    const pill = (await moves.boundingBox())!;
    const canvas = (await page.locator('canvas').boundingBox())!;
    expect(pill.y + pill.height).toBeLessThanOrEqual(844);
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(pill.y + 1);
    // Topmost element at the pill's centre is the pill itself, not the canvas.
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.moves') !== null, [
      pill.x + pill.width / 2,
      pill.y + pill.height / 2,
    ]);
    expect(hit).toBe(true);
  });

  test('Enter on the win screen advances exactly one level', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.level-name')).toHaveText('Eğ');
    await page.keyboard.down('ArrowUp');
    await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(page.locator('.level-name')).toHaveText('Yavaş gir');
  });

  test('winning shows stars and saves progress', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.level-name')).toHaveText('Eğ');
    await page.keyboard.down('ArrowUp');
    await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.up('ArrowUp');
    const stars = page.locator('.stars');
    await expect(stars).toHaveAttribute('aria-label', /^[123] \/ 3 yıldız$/);
    await expect(page.locator('.stars .star.on')).not.toHaveCount(0);
    await expect(page.locator('.badge-record')).toBeVisible(); // first finish is always a record
    await page.reload();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tilt.progress.v1') ?? 'null'));
    expect(saved?.levels?.['w1-01']?.stars).toBeGreaterThanOrEqual(1);
  });
});

test.describe('lab', () => {
  test('lab level list loads', async ({ page }) => {
    await page.goto('./?lab');
    await expect(page.locator('.level-name')).toHaveText('Sekme');
    await expect(page.locator('.level-code')).toHaveText('L-1');
  });

  test('portrait screenshot of every lab level', async ({ browser }) => {
    // Software GL in CI uploads the 4k panorama and 2k wood slowly; a phone GPU does it in a frame.
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    for (let i = 1; i <= 10; i++) {
      const id = `lab-${String(i).padStart(2, '0')}`;
      await page.goto(`./?lab&level=${id}`);
      await expect(page.locator('.level-code')).toHaveText(`L-${i}`, { timeout: 15_000 });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `e2e/__shots__/${id}.png` });
    }
    await ctx.close();
  });
});

test('the debug line shows the DPR in use and FXAA on the low tier', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  await page.goto('./?debug&quality=low#/level/w1-01');
  await expect(page.getByText(/fps · low ×1\.5 fxaa ·/)).toBeVisible({ timeout: 15_000 });
  await ctx.close();
});
