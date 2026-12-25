/** Plan 8: the places are gone; a place chosen in an older version is simply forgotten. */
export function clearLegacyPlace(storage: Storage): void {
  try {
    storage.removeItem('tilt.place.v1');
  } catch {
    // Storage may be unavailable (private mode); nothing to clear then.
  }
}
