import { isPlaceId, unlockedPlaces, type Backdrop } from '../places/places';

const KEY = 'tilt.place.v1';

/** The chosen backdrop; anything unknown, broken, unreadable or not yet open reads as the sky. */
export function loadPlace(storage: Storage, totalStars: number): Backdrop {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    return 'sky';
  }
  if (raw === 'plain') return 'plain';
  return isPlaceId(raw) && unlockedPlaces(totalStars).includes(raw) ? raw : 'sky';
}

export function savePlace(storage: Storage, id: Backdrop): void {
  try {
    storage.setItem(KEY, JSON.stringify(id));
  } catch {
    // Storage full or blocked (private mode): the choice simply does not persist.
  }
}
