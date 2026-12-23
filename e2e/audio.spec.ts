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
