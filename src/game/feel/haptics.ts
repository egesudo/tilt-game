const nav = (): Navigator | undefined => (typeof navigator === 'undefined' ? undefined : navigator);

/** Android browsers have it; iPhone Safari does not. */
export function canVibrate(n: Navigator | undefined = nav()): boolean {
  return typeof n?.vibrate === 'function';
}

export function vibrate(pattern: number[], n: Navigator | undefined = nav()): void {
  try {
    if (canVibrate(n)) n!.vibrate(pattern);
  } catch {
    // Some browsers throw without a user gesture or in a blocked frame: no buzz, no error.
  }
}
