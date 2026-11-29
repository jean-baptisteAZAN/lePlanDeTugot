import { useState } from 'react';
import { Alert } from 'react-native';

import { PhotoStrip, type StripItem } from '@/features/photos/PhotoStrip';
import { PhotoViewer } from '@/features/photos/PhotoViewer';
import { pickPhotos } from '@/features/photos/pickPhotos';
import { MAX_PHOTOS_PER_PLACE, type PendingPhoto, type PlacePhoto, photoUri } from '@/features/photos/types';

type Props = {
  saved: PlacePhoto[];
  pending: PendingPhoto[];
  removedIds: string[];
  onChangePending: (pending: PendingPhoto[]) => void;
  onChangeRemovedIds: (removedIds: string[]) => void;
  disabled?: boolean;
};

/** Saved + pending photos of a place, with add/remove and a fullscreen viewer. Edits apply on form save. */
export function PhotosField({ saved, pending, removedIds, onChangePending, onChangeRemovedIds, disabled }: Props) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const items: StripItem[] = [
    ...saved
      .filter((photo) => !removedIds.includes(photo.id))
      .map((photo) => ({ key: photo.id, uri: photoUri(photo), pending: false })),
    ...pending.map((photo) => ({ key: photo.key, uri: photo.uri, pending: true })),
  ];
  const remaining = MAX_PHOTOS_PER_PLACE - items.length;

  async function handleAdd() {
    const picked = await pickPhotos(remaining);
    if (picked.length > 0) {
      onChangePending([...pending, ...picked].slice(0, pending.length + remaining));
    }
  }

  function handleRemove(item: StripItem) {
    if (item.pending) {
      onChangePending(pending.filter((photo) => photo.key !== item.key));
      return;
    }
    Alert.alert('Retirer cette photo ?', 'Elle sera supprimée pour vous deux à l’enregistrement.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: () => onChangeRemovedIds([...removedIds, item.key]) },
    ]);
  }

  return (
    <>
      <PhotoStrip
        items={items}
        canAdd={remaining > 0}
        disabled={disabled}
        onAdd={() => void handleAdd()}
        onRemove={handleRemove}
        onOpen={setViewerIndex}
      />
      <PhotoViewer uris={items.map((item) => item.uri)} index={viewerIndex} onClose={() => setViewerIndex(null)} />
    </>
  );
}
