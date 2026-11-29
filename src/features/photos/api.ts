import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Unsubscribe,
  writeBatch,
} from 'firebase/firestore';

import { compressPhoto } from '@/features/photos/compress';
import type { PlacePhoto, PhotoChanges } from '@/features/photos/types';
import { auth, db } from '@/lib/firebase';

function photosCollection(placeId: string) {
  return collection(db, 'places', placeId, 'photos');
}

export function subscribePlacePhotos(
  placeId: string,
  onData: (photos: PlacePhoto[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(photosCollection(placeId), orderBy('createdAt', 'asc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<PlacePhoto, 'id'>;
          return { ...data, id: document.id, createdAt: data.createdAt ?? null };
        }),
      );
    },
    onError,
  );
}

export async function addPlacePhoto(placeId: string, uri: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  const photo = await compressPhoto(uri);
  await addDoc(photosCollection(placeId), {
    data: photo.data,
    width: photo.width,
    height: photo.height,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
}

export async function deletePlacePhoto(placeId: string, photoId: string): Promise<void> {
  await deleteDoc(doc(db, 'places', placeId, 'photos', photoId));
}

/** Deletes every photo of a place (used before deleting the place itself). */
export async function deleteAllPlacePhotos(placeId: string): Promise<void> {
  const snapshot = await getDocs(photosCollection(placeId));
  if (snapshot.empty) return;
  const batch = writeBatch(db);
  snapshot.docs.forEach((document) => batch.delete(document.ref));
  await batch.commit();
}

/**
 * Uploads pending photos and deletes removed ones, one by one so a single failure doesn't
 * block the others. Resolves to `true` when everything went through.
 */
export async function applyPhotoChanges(placeId: string, changes: PhotoChanges): Promise<boolean> {
  let ok = true;
  for (const photoId of changes.removedIds) {
    try {
      await deletePlacePhoto(placeId, photoId);
    } catch (error) {
      console.warn('Photo delete failed', error);
      ok = false;
    }
  }
  for (const pending of changes.added) {
    try {
      await addPlacePhoto(placeId, pending.uri);
    } catch (error) {
      console.warn('Photo upload failed', error);
      ok = false;
    }
  }
  return ok;
}
