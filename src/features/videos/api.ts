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

export type Video = {
  id: string;
  videoId: string;
  url: string;
  title: string;
  channel: string | null;
  thumbnailUrl: string | null;
  comment: string | null;
  seen: boolean;
  createdBy: string;
  createdAt: Timestamp;
};

export type VideoInput = Pick<Video, 'videoId' | 'url' | 'title' | 'channel' | 'thumbnailUrl' | 'comment'>;

export const VIDEO_TITLE_MAX = 200;
export const VIDEO_COMMENT_MAX = 2000;

const videosCollection = collection(db, 'videos');

export function subscribeVideos(onData: (videos: Video[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(
    query(videosCollection, orderBy('createdAt', 'desc')),
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<Video, 'id'>;
          return { id: document.id, ...data, seen: data.seen === true };
        }),
      );
    },
    onError,
  );
}

export async function createVideo(input: VideoInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Not authenticated');
  }
  await addDoc(videosCollection, { ...input, seen: false, createdBy: uid, createdAt: serverTimestamp() });
}

export async function deleteVideo(id: string): Promise<void> {
  await deleteDoc(doc(db, 'videos', id));
}

export type VideoEdit = Pick<Video, 'title' | 'comment'>;

export async function updateVideo(id: string, edit: VideoEdit): Promise<void> {
  const title = edit.title.trim();
  if (title.length === 0 || title.length > VIDEO_TITLE_MAX) {
    throw new Error('Invalid video title');
  }
  const trimmedComment = edit.comment?.trim() ?? '';
  if (trimmedComment.length > VIDEO_COMMENT_MAX) {
    throw new Error('Invalid video comment');
  }
  await updateDoc(doc(db, 'videos', id), {
    title,
    comment: trimmedComment.length > 0 ? trimmedComment : null,
  });
}

export async function setVideoSeen(id: string, seen: boolean): Promise<void> {
  await updateDoc(doc(db, 'videos', id), { seen });
}
