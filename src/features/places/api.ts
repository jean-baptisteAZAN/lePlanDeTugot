import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Unsubscribe,
  updateDoc,
} from 'firebase/firestore';

import { deleteAllPlacePhotos } from '@/features/photos/api';
import type { Place, PlaceInput } from '@/features/places/types';
import { auth, db } from '@/lib/firebase';

const placesCollection = collection(db, 'places');

export async function createPlace(input: PlaceInput, cityId: string): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  const ref = await addDoc(placesCollection, {
    ...input,
    rating: null,
    ratings: input.status === 'done' && input.rating !== null ? { [uid]: input.rating } : {},
    cityId,
    createdBy: uid,
    likedBy: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/**
 * `input.rating` is the current user's own rating. Only `ratings.<uid>` is written so the
 * partner's rating stays intact. Rating under the new system drops the legacy shared rating.
 * A null rating on a done place leaves existing ratings untouched (partner/legacy already rated).
 */
export async function updatePlace(id: string, input: PlaceInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  const { rating, ...fields } = input;
  const ratingFields: Record<string, unknown> =
    input.status === 'todo'
      ? { rating: null, ratings: {} }
      : rating !== null
        ? { rating: null, [`ratings.${uid}`]: rating }
        : {};
  await updateDoc(doc(db, 'places', id), { ...fields, ...ratingFields, updatedAt: serverTimestamp() });
}

export async function deletePlace(id: string): Promise<void> {
  await deleteAllPlacePhotos(id);
  await deleteDoc(doc(db, 'places', id));
}

export async function placeExists(id: string): Promise<boolean> {
  const snapshot = await getDoc(doc(db, 'places', id));
  return snapshot.exists();
}

export function subscribePlaces(
  onData: (places: Place[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(placesCollection, orderBy('createdAt', 'desc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<Place, 'id'>;
          return {
            ...data,
            id: document.id,
            likedBy: Array.isArray(data.likedBy) ? data.likedBy : [],
            rating: data.rating ?? null,
            ratings: data.ratings && typeof data.ratings === 'object' ? data.ratings : {},
            cityId: typeof data.cityId === 'string' ? data.cityId : null,
          };
        }),
      );
    },
    onError,
  );
}

export async function setLiked(id: string, liked: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  await updateDoc(doc(db, 'places', id), {
    likedBy: liked ? arrayUnion(uid) : arrayRemove(uid),
    updatedAt: serverTimestamp(),
  });
}
