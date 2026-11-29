import type { Place, Rating } from '@/features/places/types';

type Ratable = Pick<Place, 'rating' | 'ratings'>;

function ratingsOf(place: Ratable): Record<string, Rating> {
  return place.ratings ?? {};
}

export function myRating(place: Ratable, uid: string): Rating | null {
  return ratingsOf(place)[uid] ?? null;
}

export function partnerRating(place: Ratable, uid: string): { uid: string; rating: Rating } | null {
  const entry = Object.entries(ratingsOf(place)).find(([key]) => key !== uid);
  return entry ? { uid: entry[0], rating: entry[1] } : null;
}

export function hasRatingsMap(place: Ratable): boolean {
  return Object.keys(ratingsOf(place)).length > 0;
}

/** Legacy shared rating, only meaningful when no one rated under the per-person system yet. */
export function legacyRating(place: Ratable): Rating | null {
  return hasRatingsMap(place) ? null : place.rating;
}

/** Mean of the per-person ratings, falling back to the legacy shared rating. */
export function placeScore(place: Ratable): number | null {
  const values = Object.values(ratingsOf(place));
  if (values.length === 0) return place.rating;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function roundedScore(place: Ratable): Rating | null {
  const score = placeScore(place);
  if (score === null) return null;
  return Math.min(5, Math.max(1, Math.round(score))) as Rating;
}

/** True when someone other than `uid` already rated the place (partner or legacy shared rating). */
export function hasOtherRating(place: Ratable, uid: string): boolean {
  return partnerRating(place, uid) !== null || legacyRating(place) !== null;
}
