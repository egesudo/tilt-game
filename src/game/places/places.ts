/** The places the wooden toy can sit in, and the total stars that open each. Stars never lock levels. */
export type PlaceId = 'sky' | 'mountain' | 'space';

export const PLACES: readonly { id: PlaceId; stars: number }[] = [
  { id: 'sky', stars: 0 },
  { id: 'mountain', stars: 15 },
  { id: 'space', stars: 40 },
];

export const isPlaceId = (v: unknown): v is PlaceId => PLACES.some((p) => p.id === v);

/** What the toy sits in: a place, or the plain cream backdrop (open from the start, no photo, no life, no ambience). */
export type Backdrop = PlaceId | 'plain';

export function unlockedPlaces(totalStars: number): PlaceId[] {
  return PLACES.filter((p) => totalStars >= p.stars).map((p) => p.id);
}

/** Places opened by going from `starsBefore` to `starsAfter` total stars, in order. */
export function newlyUnlocked(starsBefore: number, starsAfter: number): PlaceId[] {
  return PLACES.filter((p) => starsBefore < p.stars && starsAfter >= p.stars).map((p) => p.id);
}

/** Stars still needed to open a place; 0 once it is open. */
export function starsToUnlock(id: PlaceId, totalStars: number): number {
  const p = PLACES.find((q) => q.id === id)!;
  return Math.max(0, p.stars - totalStars);
}
