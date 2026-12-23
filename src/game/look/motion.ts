let forced = false;

/** The "Azaltılmış efekt" setting: forces reduced motion on top of the OS preference. */
export function setReducedEffects(on: boolean): void {
  forced = on;
}

/**
 * `prefers-reduced-motion: reduce` or the reduced-effects setting: squash, pulse and flow
 * animations stay off; shadows stay on. Read when a board is built, so it applies from the next level.
 */
export function prefersReducedMotion(): boolean {
  return forced || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
