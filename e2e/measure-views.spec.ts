import { test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { fitView, type Dir } from '../src/game/places/plate';

// A tool, not a check: run with MEASURE=1 to (re)write src/game/places/plate-views.json from the
// directions the camera really looks in — every level, portrait and landscape, the menu demo,
// in the play pose and in the far pose (level intro and win).
test.skip(!process.env.MEASURE, 'measuring tool: MEASURE=1 runs it');
test.setTimeout(900_000);

type W = { __tilt: { renderer: { viewCorners(): Dir[]; startCameraMove(r: string, reduced: boolean): void } }; __tiltLevels: { id: string }[] };

async function poses(page: Page, play: Dir[], far: Dir[]) {
  await page.waitForFunction(() => !!(window as unknown as W).__tilt);
  await page.waitForTimeout(2200); // the level intro has ended
  play.push(...(await page.evaluate(() => (window as unknown as W).__tilt.renderer.viewCorners())));
  await page.evaluate(() => (window as unknown as W).__tilt.renderer.startCameraMove('won', false));
  await page.waitForTimeout(1600); // the pull-back has reached the far pose and holds it
  far.push(...(await page.evaluate(() => (window as unknown as W).__tilt.renderer.viewCorners())));
}

test('measure plate views', async ({ browser }) => {
  const play: Dir[] = [];
  const far: Dir[] = [];
  // Phone and desktop through every level; a tablet (the widest canvas) through a few — the view's
  // direction does not change between levels, only its distance.
  const screens = [
    { viewport: { width: 390, height: 844 }, all: true },
    { viewport: { width: 1280, height: 720 }, all: true },
    { viewport: { width: 820, height: 1180 }, all: false },
  ];
  for (const { viewport, all } of screens) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    await page.goto('./?debug#/');
    await poses(page, play, far);
    const every = await page.evaluate(() => (window as unknown as W).__tiltLevels.map((l) => l.id).filter((id) => !id.startsWith('lab')));
    const ids = all ? every : ['w1-01', 'w2-10', 'w3-10'];
    for (const id of ids) {
      await page.goto(`./?debug&level=${id}`);
      await poses(page, play, far);
    }
    await ctx.close();
  }
  const views = { play: fitView(play, 6), far: fitView(far, 6) };
  writeFileSync('src/game/places/plate-views.json', JSON.stringify(views, null, 2) + '\n');
  console.log(JSON.stringify(views));
});
