import { isPlaceId, unlockedPlaces, type PlaceId } from '../places/places';

const KEY = 'tilt.place.v1';

/** The chosen place; anything unknown, broken, unreadable or not yet open reads as the sky. */
export function loadPlace(storage: Storage, totalStars: number): PlaceId {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    return 'sky';
  }
  return isPlaceId(raw) && unlockedPlaces(totalStars).includes(raw) ? raw : 'sky';
}

export function savePlace(storage: Storage, id: PlaceId): void {
  try {
    storage.setItem(KEY, JSON.stringify(id));
  } catch {
    // Storage full or blocked (private mode): the choice simply does not persist.
  }
}
