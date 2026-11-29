import { useEffect, useState } from 'react';

import { subscribePlacePhotos } from '@/features/photos/api';
import type { PlacePhoto } from '@/features/photos/types';

type PhotosSnapshot = {
  placeId: string | null;
  photos: PlacePhoto[];
};

const EMPTY_SNAPSHOT: PhotosSnapshot = { placeId: null, photos: [] };

/** Live photos of one place. Only use on the detail screen (each photo is a doc read). */
export function usePlacePhotos(placeId: string | undefined): { photos: PlacePhoto[]; loading: boolean } {
  const [snapshot, setSnapshot] = useState<PhotosSnapshot>(EMPTY_SNAPSHOT);

  useEffect(() => {
    if (!placeId) return;
    const unsubscribe = subscribePlacePhotos(
      placeId,
      (photos) => setSnapshot({ placeId, photos }),
      (error) => {
        console.warn('Photos subscription failed', error);
        setSnapshot({ placeId, photos: [] });
      },
    );
    return () => {
      unsubscribe();
      setSnapshot(EMPTY_SNAPSHOT);
    };
  }, [placeId]);

  const isCurrent = placeId !== undefined && snapshot.placeId === placeId;
  return { photos: isCurrent ? snapshot.photos : [], loading: placeId !== undefined && !isCurrent };
}
