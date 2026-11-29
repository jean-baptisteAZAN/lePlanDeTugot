import type { Timestamp } from 'firebase/firestore';

export type CategoryKey = 'resto' | 'bar' | 'cafe' | 'activite' | 'culture' | 'autre';

export type PlaceStatus = 'todo' | 'done';

export type Rating = 1 | 2 | 3 | 4 | 5;

export type Place = {
  id: string;
  name: string;
  category: CategoryKey;
  address: string;
  lat: number;
  lng: number;
  googlePlaceId: string | null;
  status: PlaceStatus;
  /** Legacy shared rating. New writes keep it null and use `ratings`. */
  rating: Rating | null;
  /** One rating per member, keyed by uid (at most 2 keys). */
  ratings: Record<string, Rating>;
  comment: string | null;
  likedBy: string[];
  cityId: string | null;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

/** Form/write input. `rating` is the CURRENT user's own rating (translated into `ratings.<uid>` by the api). */
export type PlaceInput = Pick<
  Place,
  'name' | 'category' | 'address' | 'lat' | 'lng' | 'googlePlaceId' | 'status' | 'rating' | 'comment'
>;
