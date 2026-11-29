import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS, Alert, Linking } from 'react-native';

import type { PendingPhoto } from '@/features/photos/types';

function toPending(assets: ImagePicker.ImagePickerAsset[], limit: number): PendingPhoto[] {
  return assets.slice(0, limit).map((asset) => ({ key: Crypto.randomUUID(), uri: asset.uri }));
}

async function fromLibrary(limit: number): Promise<PendingPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 1,
  });
  return result.canceled ? [] : toPending(result.assets, limit);
}

async function fromCamera(): Promise<PendingPhoto[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Appareil photo bloqué', 'Autorise l’accès à l’appareil photo dans les réglages.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Réglages', onPress: () => void Linking.openSettings() },
    ]);
    return [];
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? [] : toPending(result.assets, 1);
}

/** Shows the Galerie / Appareil photo sheet and resolves with the picked photos (maybe none). */
export function pickPhotos(limit: number): Promise<PendingPhoto[]> {
  return new Promise((resolve) => {
    if (limit <= 0) {
      resolve([]);
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      { options: ['Galerie', 'Appareil photo', 'Annuler'], cancelButtonIndex: 2, title: 'Ajouter des photos' },
      (index) => {
        const run = index === 0 ? fromLibrary(limit) : index === 1 ? fromCamera() : Promise.resolve([]);
        run.then(resolve).catch((error: unknown) => {
          console.warn('Photo pick failed', error);
          Alert.alert('Oups', 'Impossible d’ajouter cette photo.');
          resolve([]);
        });
      },
    );
  });
}
