import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';

import { auth, db } from '@/lib/firebase';

export type CellarKind = 'vin' | 'cocktail' | 'boisson';

export type CellarItem = {
  id: string;
  name: string;
  kind: CellarKind;
  category: string | null;
  pairing: string | null;
  note: string | null;
  createdBy: string;
  createdAt: Timestamp;
};

export type CellarItemInput = Pick<CellarItem, 'name' | 'kind' | 'category' | 'pairing' | 'note'>;

export const CELLAR_NAME_MAX = 200;
export const CELLAR_TEXT_MAX = 500;

export const KIND_LABELS: Record<CellarKind, string> = {
  vin: 'Vin',
  cocktail: 'Cocktail',
  boisson: 'Boisson',
};

export const KIND_GROUP_LABELS: Record<CellarKind, string> = {
  vin: 'Vins',
  cocktail: 'Cocktails',
  boisson: 'Boissons',
};

const cellarCollection = collection(db, 'cellar');

export function subscribeCellar(
  onData: (items: CellarItem[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(cellarCollection, orderBy('createdAt', 'desc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => ({
          id: document.id,
          ...(document.data({ serverTimestamps: 'estimate' }) as Omit<CellarItem, 'id'>),
        })),
      );
    },
    onError,
  );
}

export async function createCellarItem(input: CellarItemInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  await addDoc(cellarCollection, { ...input, createdBy: uid, createdAt: serverTimestamp() });
}

export async function deleteCellarItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'cellar', id));
}
