/**
 * Events that may start Web Audio. A touch pointerdown is not a user activation (only pointerup/touchend/click are),
 * so listening to pointerdown alone would leave the first tap on a phone silent.
 */
export const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
