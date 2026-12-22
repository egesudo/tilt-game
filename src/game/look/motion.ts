/** `prefers-reduced-motion: reduce`: squash, pulse and flow animations stay off; shadows stay on. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
