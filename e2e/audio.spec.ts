import { expect, test } from '@playwright/test';

type Cue = Record<string, unknown>;
type AudioWindow = Window & { __tiltAudio?: { renderCue(c: Cue): Promise<{ peak: number; activeS: number }> } };

const CUES: Cue[] = [
  ...['wood', 'metal', 'rubber', 'ball'].flatMap((surface) => [0.3, 1].map((strength) => ({ kind: 'knock', surface, strength }))),
  ...['felt', 'wood', 'ice', 'sand', 'rubber'].map((floor) => ({ kind: 'land', floor, strength: 1 })),
  ...['bumper', 'goal', 'skim', 'reject', 'trap', 'checkpoint', 'goalsUnlocked', 'record'].map((kind) => ({ kind })),
  ...[1, 2, 3].map((stars) => ({ kind: 'win', stars })),
];

test('every cue renders, audible and unclipped', async ({ page }) => {
  await page.goto('./?debug');
  await page.waitForFunction(() => !!(window as unknown as AudioWindow).__tiltAudio);
  await page.locator('canvas').click();
  const out = await page.evaluate(async (cues) => {
    const a = (window as unknown as AudioWindow).__tiltAudio!;
    const r: { cue: Cue; peak: number; activeS: number }[] = [];
    for (const cue of cues) r.push({ cue, ...(await a.renderCue(cue)) });
    return r;
  }, CUES);
  for (const r of out) {
    expect(r.peak, JSON.stringify(r)).toBeGreaterThan(0.003);
    expect(r.peak, JSON.stringify(r)).toBeLessThan(1);
    if (r.cue.kind === 'knock') expect(r.activeS, JSON.stringify(r)).toBeLessThan(0.8);
    if (r.cue.kind === 'win' && r.cue.stars === 3) expect(r.activeS).toBeGreaterThan(0.6);
  }
});

type FeelWindow = Window & { __tilt?: unknown; __tiltFeelLog?: string[]; __tiltAudio?: { state: string } };
const feelLog = (page: import('@playwright/test').Page) => page.evaluate(() => [...((window as unknown as FeelWindow).__tiltFeelLog ?? [])]);
const audioState = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as FeelWindow).__tiltAudio?.state);

async function winLevel1(page: import('@playwright/test').Page) {
  await page.goto('./?debug');
  await page.waitForFunction(() => !!(window as unknown as FeelWindow).__tilt);
  await page.locator('canvas').click();
  await page.waitForTimeout(400);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByRole('heading', { name: 'Harika!' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.up('ArrowUp');
}

test('winning level 1 plays goal and win', async ({ page }) => {
  await winLevel1(page);
  const log = await feelLog(page);
  expect(log).toContain('goal');
  expect(log.some((n) => n.startsWith('win:'))).toBe(true);
  expect(await audioState(page)).toBe('running');
});

test('the first tap on a menu button turns sound on', async ({ page }) => {
  await winLevel1(page);
  await page.goto('./?debug#/');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  expect(await audioState(page)).toBe('none');
  await page.getByRole('button', { name: 'Oyna' }).click();
  await expect.poll(() => audioState(page)).toBe('running');
});

test('the menu demo stays silent', async ({ page }) => {
  await winLevel1(page);
  await page.goto('./?debug#/');
  await page.reload();
  await page.getByRole('button', { name: 'Ayarlar' }).click();
  await page.getByRole('button', { name: 'Geri' }).click();
  await expect(page.getByRole('button', { name: 'Oyna' })).toBeVisible();
  await page.waitForTimeout(5000);
  expect((await feelLog(page)).filter((n) => /^(knock|goal|win)/.test(n))).toEqual([]);
});
