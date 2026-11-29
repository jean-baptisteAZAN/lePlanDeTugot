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

export type FilmMediaType = 'movie' | 'tv';

export type Film = {
  id: string;
  tmdbId: number | null;
  mediaType: FilmMediaType;
  title: string;
  year: number | null;
  posterUrl: string | null;
  overview: string | null;
  comment: string | null;
  seen: boolean;
  createdBy: string;
  createdAt: Timestamp;
};

export type FilmInput = Pick<Film, 'tmdbId' | 'mediaType' | 'title' | 'year' | 'posterUrl' | 'overview' | 'comment'>;

export const FILM_TITLE_MAX = 200;
export const FILM_POSTER_MAX = 500;
export const FILM_OVERVIEW_MAX = 1000;
export const FILM_COMMENT_MAX = 2000;

const filmsCollection = collection(db, 'films');

export function subscribeFilms(onData: (films: Film[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(
    query(filmsCollection, orderBy('createdAt', 'desc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<Film, 'id'>;
          return { id: document.id, ...data, mediaType: data.mediaType === 'tv' ? 'tv' : 'movie', seen: data.seen === true };
        }),
      );
    },
    onError,
  );
}

function optionalText(value: string | null, max: number): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.slice(0, max) : null;
}

export async function createFilm(input: FilmInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  const title = input.title.trim().slice(0, FILM_TITLE_MAX);
  if (title.length === 0) {
    throw new Error('Invalid film title');
  }
  const posterUrl = input.posterUrl && input.posterUrl.length <= FILM_POSTER_MAX ? input.posterUrl : null;
  await addDoc(filmsCollection, {
    tmdbId: typeof input.tmdbId === 'number' ? input.tmdbId : null,
    mediaType: input.mediaType,
    title,
    year: typeof input.year === 'number' ? input.year : null,
    posterUrl,
    overview: optionalText(input.overview, FILM_OVERVIEW_MAX),
    comment: optionalText(input.comment, FILM_COMMENT_MAX),
    seen: false,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
}

export async function deleteFilm(id: string): Promise<void> {
  await deleteDoc(doc(db, 'films', id));
}

export type FilmEdit = Pick<Film, 'title' | 'comment'>;

export async function updateFilm(id: string, edit: FilmEdit): Promise<void> {
  const title = edit.title.trim();
  if (title.length === 0 || title.length > FILM_TITLE_MAX) {
    throw new Error('Invalid film title');
  }
  const trimmedComment = edit.comment?.trim() ?? '';
  if (trimmedComment.length > FILM_COMMENT_MAX) {
    throw new Error('Invalid film comment');
  }
  await updateDoc(doc(db, 'films', id), {
    title,
    comment: trimmedComment.length > 0 ? trimmedComment : null,
  });
}

export async function setFilmSeen(id: string, seen: boolean): Promise<void> {
  await updateDoc(doc(db, 'films', id), { seen });
}
