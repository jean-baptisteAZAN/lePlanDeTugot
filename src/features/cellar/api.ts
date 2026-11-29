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

export type CellarKind = 'vin' | 'cocktail' | 'boisson';

export type CellarItem = {
  id: string;
  name: string;
  kind: CellarKind;
  category: string | null;
  pairing: string | null;
  note: string | null;
  /** Missing on legacy docs; normalized to false on read. */
  drunk: boolean;
  /** wineapi.io id of the linked wine; null on legacy / manual entries. */
  wineApiId: string | null;
  /** Compact snapshot of the wineapi.io details; null when not fetched yet. */
  wine: WineSnapshot | null;
  createdBy: string;
  createdAt: Timestamp;
};

export type WineScore = { source: string | null; score: string | null; note: string | null };

/** Trimmed copy of GET /wines/{id}, stored on the cellar doc (no nested ids). */
export type WineSnapshot = {
  name: string;
  vintage: number | null;
  type: string | null;
  body: string | null;
  acidity: string | null;
  elaborate: string | null;
  classification: string | null;
  averageRating: number | null;
  ratingsCount: number | null;
  wineryName: string | null;
  regionName: string | null;
  country: string | null;
  appellation: string | null;
  grapes: string[];
  alcoholContent: number | null;
  description: string | null;
  imageUrl: string | null;
  /** Raw English food values, translated at display time. */
  pairings: string[];
  scores: WineScore[];
  fetchedAt: string;
};

export type CellarItemInput = Pick<CellarItem, 'name' | 'kind' | 'category' | 'note'> & {
  wineApiId?: string | null;
  wine?: WineSnapshot | null;
};

/** Only these keys may be updated (Firestore rules enforce the same allowlist). */
export type CellarItemUpdate = Partial<Pick<CellarItem, 'name' | 'kind' | 'category' | 'note' | 'drunk'>>;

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
        snapshot.docs.map((document) => {
          const data = document.data({ serverTimestamps: 'estimate' }) as Omit<CellarItem, 'id'>;
          return {
            ...data,
            id: document.id,
            category: data.category ?? null,
            pairing: data.pairing ?? null,
            note: data.note ?? null,
            drunk: data.drunk === true,
            wineApiId: typeof data.wineApiId === 'string' ? data.wineApiId : null,
            wine: data.wine && typeof data.wine === 'object' ? normalizeSnapshot(data.wine) : null,
          };
        }),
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
  await addDoc(cellarCollection, {
    name: clampName(input.name),
    kind: input.kind,
    category: clampNote(input.category),
    pairing: null,
    note: clampNote(input.note),
    drunk: false,
    wineApiId: input.wineApiId ?? null,
    wine: input.wineApiId ? (input.wine ?? null) : null,
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
}

export async function updateCellarItem(id: string, partial: CellarItemUpdate): Promise<void> {
  const patch: CellarItemUpdate = {};
  if (partial.name !== undefined) {
    const name = clampName(partial.name);
    if (name.length === 0) throw new Error('Empty name');
    patch.name = name;
  }
  if (partial.kind !== undefined) patch.kind = partial.kind;
  if (partial.category !== undefined) patch.category = clampNote(partial.category);
  if (partial.note !== undefined) patch.note = clampNote(partial.note);
  if (partial.drunk !== undefined) patch.drunk = partial.drunk;
  if (Object.keys(patch).length === 0) return;
  await updateDoc(doc(db, 'cellar', id), patch);
}

/** Links a cellar item to a wineapi.io wine (snapshot may be null and fetched later). */
export async function linkCellarWine(id: string, wineApiId: string, wine: WineSnapshot | null): Promise<void> {
  await updateDoc(doc(db, 'cellar', id), { wineApiId, wine });
}

/** Defensive defaults so older / partial snapshots never crash the sheet. */
function normalizeSnapshot(raw: Partial<WineSnapshot>): WineSnapshot {
  return {
    name: raw.name ?? '',
    vintage: raw.vintage ?? null,
    type: raw.type ?? null,
    body: raw.body ?? null,
    acidity: raw.acidity ?? null,
    elaborate: raw.elaborate ?? null,
    classification: raw.classification ?? null,
    averageRating: raw.averageRating ?? null,
    ratingsCount: raw.ratingsCount ?? null,
    wineryName: raw.wineryName ?? null,
    regionName: raw.regionName ?? null,
    country: raw.country ?? null,
    appellation: raw.appellation ?? null,
    grapes: Array.isArray(raw.grapes) ? raw.grapes : [],
    alcoholContent: raw.alcoholContent ?? null,
    description: raw.description ?? null,
    imageUrl: raw.imageUrl ?? null,
    pairings: Array.isArray(raw.pairings) ? raw.pairings : [],
    scores: Array.isArray(raw.scores) ? raw.scores : [],
    fetchedAt: raw.fetchedAt ?? '',
  };
}

export async function setCellarDrunk(id: string, drunk: boolean): Promise<void> {
  await updateDoc(doc(db, 'cellar', id), { drunk });
}

function clampName(value: string): string {
  return value.trim().slice(0, CELLAR_NAME_MAX);
}

function clampNote(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.slice(0, CELLAR_TEXT_MAX) : null;
}

export async function deleteCellarItem(id: string): Promise<void> {
  await deleteDoc(doc(db, 'cellar', id));
}
