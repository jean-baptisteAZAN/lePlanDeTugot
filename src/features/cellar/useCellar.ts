import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { type CellarItem, subscribeCellar } from '@/features/cellar/api';

type CellarSnapshot = {
  uid: string | null;
  items: CellarItem[];
  error: Error | null;
};

const EMPTY_SNAPSHOT: CellarSnapshot = { uid: null, items: [], error: null };

export function useCellar(): { items: CellarItem[]; loading: boolean; error: Error | null } {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [snapshot, setSnapshot] = useState<CellarSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    if (!uid) return;
    const unsubscribe = subscribeCellar(
      (items) => setSnapshot({ uid, items, error: null }),
      (error) => setSnapshot((previous) => ({ uid, items: previous.uid === uid ? previous.items : [], error })),
    );
    return () => {
      unsubscribe();
      setSnapshot(EMPTY_SNAPSHOT);
    };
  }, [uid]);

  const isCurrent = uid !== null && snapshot.uid === uid;
  return {
    items: isCurrent ? snapshot.items : [],
    loading: uid !== null && !isCurrent,
    error: isCurrent ? snapshot.error : null,
  };
}
