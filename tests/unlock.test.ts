import { expect, test } from 'vitest';
import { UNLOCK_EVENTS } from '../src/game/feel/unlock';

test('sound unlocks on the events that activate a page on phones, not only on pointerdown', () => {
  // A touch pointerdown is not a user activation; touchend, pointerup and click are (HTML user-activation rules).
  for (const e of ['pointerup', 'touchend', 'click', 'keydown', 'pointerdown']) expect(UNLOCK_EVENTS).toContain(e);
});
