import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { subscribeFilms, type Film } from '@/features/films/api';

type FilmsSnapshot = {
  uid: string | null;
  films: Film[];
  error: Error | null;
};

const EMPTY_SNAPSHOT: FilmsSnapshot = { uid: null, films: [], error: null };

export function useFilms(): { films: Film[]; loading: boolean; error: Error | null } {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [snapshot, setSnapshot] = useState<FilmsSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeFilms(
      (films) => setSnapshot({ uid, films, error: null }),
      (error) =>
        setSnapshot((previous) => ({ uid, films: previous.uid === uid ? previous.films : [], error })),
    );
    return () => {
      unsubscribe();
      setSnapshot(EMPTY_SNAPSHOT);
    };
  }, [uid]);

  const isCurrent = uid !== null && snapshot.uid === uid;
  return {
    films: isCurrent ? snapshot.films : [],
    loading: uid !== null && !isCurrent,
    error: isCurrent ? snapshot.error : null,
  };
}
