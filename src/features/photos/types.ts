import type { Timestamp } from 'firebase/firestore';

export const MAX_PHOTOS_PER_PLACE = 6;

/** Must match the Firestore rule cap on `data.size()`. */
export const MAX_PHOTO_BASE64_LENGTH = 900_000;

/** Saved photo, stored as `places/{placeId}/photos/{id}`. `data` is a base64 JPEG without `data:` prefix. */
export type PlacePhoto = {
  id: string;
  data: string;
  width: number;
  height: number;
  createdBy: string;
  createdAt: Timestamp | null;
};

/** Photo picked in the form but not uploaded yet. */
export type PendingPhoto = {
  key: string;
  uri: string;
};

/** Photo edits collected by the form, applied after the place itself is saved. */
export type PhotoChanges = {
  added: PendingPhoto[];
  removedIds: string[];
};

export const NO_PHOTO_CHANGES: PhotoChanges = { added: [], removedIds: [] };

export function photoUri(photo: PlacePhoto): string {
  return `data:image/jpeg;base64,${photo.data}`;
}
