import { CATEGORY_BY_KEY } from '@/features/places/categories';
import type { Place } from '@/features/places/types';
import type { AppUser } from '@/features/users/api';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

type PartnerMessage = {
  title: string;
  body: string;
  data: Record<string, string>;
};

async function sendToPartner(
  users: readonly AppUser[],
  myUid: string,
  build: (senderName: string) => PartnerMessage,
): Promise<void> {
  try {
    const me = users.find((appUser) => appUser.id === myUid);
    const partner = users.find((appUser) => appUser.id !== myUid);
    if (!partner?.expoPushToken) return;

    const message = build(me?.displayName ?? 'Quelqu’un');
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: partner.expoPushToken, sound: 'default', ...message }),
    });
    if (!response.ok) {
      console.warn('Expo push failed', response.status, await response.text());
    }
  } catch (error) {
    console.warn('Partner push failed', error);
  }
}

export function notifyPartner(
  place: Pick<Place, 'id' | 'name' | 'category'>,
  users: readonly AppUser[],
  myUid: string,
  cityName: string | null,
): Promise<void> {
  return sendToPartner(users, myUid, (senderName) => {
    const categoryLabel = CATEGORY_BY_KEY[place.category].label;
    const details = cityName ? `${categoryLabel}, ${cityName}` : categoryLabel;
    return {
      title: 'Nouveau lieu',
      body: `${senderName} a ajouté ${place.name} (${details})`,
      data: { placeId: place.id },
    };
  });
}

export function notifyPartnerPlusOne(
  place: Pick<Place, 'id' | 'name'>,
  users: readonly AppUser[],
  myUid: string,
): Promise<void> {
  return sendToPartner(users, myUid, (senderName) => ({
    title: '+1 !',
    body: `${senderName} dit +1 pour ${place.name}`,
    data: { placeId: place.id },
  }));
}

export function notifyPartnerCellar(itemName: string, users: readonly AppUser[], myUid: string): Promise<void> {
  return sendToPartner(users, myUid, (senderName) => ({
    title: 'Nouvelle bouteille',
    body: `${senderName} a ajouté ${itemName} à la cave`,
    data: { screen: 'cave' },
  }));
}

export function notifyPartnerVideo(videoTitle: string, users: readonly AppUser[], myUid: string): Promise<void> {
  return sendToPartner(users, myUid, (senderName) => ({
    title: 'Nouvelle vidéo',
    body: `${senderName} a partagé une vidéo : ${videoTitle}`,
    data: { screen: 'videos' },
  }));
}

export function notifyPartnerFilm(filmTitle: string, users: readonly AppUser[], myUid: string): Promise<void> {
  return sendToPartner(users, myUid, () => ({
    title: 'Nouveau film à voir',
    body: filmTitle,
    data: { screen: 'videos' },
  }));
}
