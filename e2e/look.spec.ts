import { expect, test } from '@playwright/test';

interface Memory {
  geometries: number;
  textures: number;
}
interface Lvl {
  id: string;
  balls: { id: string }[];
}
type TiltWindow = Window & {
  __tilt: { loadLevel(l: unknown): void; debugMemory(): Memory; setGhost(g: unknown, kind: string): void };
  __tiltLevels: Lvl[];
};

test('memory stays flat over 20 level loads', async ({ page }) => {
  // A forced tier keeps the quality governor out of it (it would rebuild materials on a slow runner).
  await page.goto('./?lab&debug&quality=low');
  await expect(page.locator('.level-code')).toHaveText('L-1');
  await page.waitForFunction(() => !!(window as unknown as TiltWindow).__tilt && !!(window as unknown as TiltWindow).__tiltLevels);
  const round = () =>
    page.evaluate(async () => {
      const w = window as unknown as TiltWindow;
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const level of w.__tiltLevels) {
        w.__tilt.loadLevel(level);
        // A ghost on every board: its materials and trail must go with the board too.
        w.__tilt.setGhost(
          {
            levelId: level.id,
            levelKey: 'e2e',
            durationMs: 1000,
            ballIds: level.balls.map((b) => b.id),
            capturedAtMs: level.balls.map(() => null),
            samples: [{ tilt: [0, 0], balls: level.balls.map(() => ({ p: [0, 0.3, 0], q: [0, 0, 0, 1] })) }],
          },
          'solution',
        );
        await frame(); // draw it, so its GPU resources exist
      }
      await new Promise((r) => setTimeout(r, 300));
      return w.__tilt.debugMemory();
    });
  const first = await round();
  const second = await round();
  expect(first.geometries).toBeGreaterThan(0);
  expect(second).toEqual(first);
});

test('lab screenshots in high and low tier', async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const tier of ['high', 'low']) {
    for (let i = 1; i <= 10; i++) {
      const id = `lab-${String(i).padStart(2, '0')}`;
      await page.goto(`./?lab&level=${id}&quality=${tier}`);
      // Software GL in CI uploads the 4k panorama and 2k wood slowly; a phone GPU does it in a frame.
      await expect(page.locator('.level-code')).toHaveText(`L-${i}`, { timeout: 15_000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `e2e/__shots__/look-${tier}-${id}.png` });
    }
  }
  await ctx.close();
  expect(errors).toEqual([]);
});
