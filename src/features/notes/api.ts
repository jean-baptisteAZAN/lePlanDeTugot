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
  updateDoc,
} from 'firebase/firestore';

import { auth, db } from '@/lib/firebase';

export type Note = {
  id: string;
  title: string;
  done: boolean;
  createdBy: string;
  createdAt: Timestamp;
};

export const NOTE_TITLE_MAX = 200;

const notesCollection = collection(db, 'notes');

export function subscribeNotes(onData: (notes: Note[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(
    query(notesCollection, orderBy('createdAt', 'desc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<Note, 'id'>;
          return { id: document.id, ...data, done: data.done === true };
        }),
      );
    },
    onError,
  );
}

export async function createNote(title: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  await addDoc(notesCollection, { title, done: false, createdBy: uid, createdAt: serverTimestamp() });
}

export async function deleteNote(id: string): Promise<void> {
  await deleteDoc(doc(db, 'notes', id));
}

export async function updateNoteTitle(id: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (trimmed.length === 0 || trimmed.length > NOTE_TITLE_MAX) {
    throw new Error('Invalid note title');
  }
  await updateDoc(doc(db, 'notes', id), { title: trimmed });
}

export async function setNoteDone(id: string, done: boolean): Promise<void> {
  await updateDoc(doc(db, 'notes', id), { done });
}
