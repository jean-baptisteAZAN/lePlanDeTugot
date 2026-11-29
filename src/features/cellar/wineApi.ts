import { CELLAR_TEXT_MAX, type WineScore, type WineSnapshot } from '@/features/cellar/api';
import { normalizeText } from '@/features/cellar/normalize';
import { env } from '@/lib/env';

/**
 * Minimal wineapi.io client. Free plan = 100 requests/day shared by both phones,
 * so everything is cached in memory and a 429 disables the feature for the session.
 */

const BASE_URL = 'https://api.wineapi.io';
const SEARCH_LIMIT = 8;

export type WineSearchResult = {
  id: string;
  name: string;
  type?: string | null;
  winery?: string | null;
  region?: string | null;
  country?: string | null;
  vintage?: number | null;
};

type Named = { id?: string; name?: string | null } | null;

export type WineDetails = {
  id: string;
  name: string;
  vintage?: number | null;
  type?: string | null;
  winery?: Named;
  region?: (Named & { country?: string | null }) | null;
  appellation?: string | { name?: string | null } | null;
  grapes?: { id?: string; name?: string | null; color?: string | null }[] | null;
  alcoholContent?: number | null;
  pairings?: { food?: string | null; confidence?: number | null; notes?: string | null }[] | null;
  body?: string | null;
  acidity?: string | null;
  elaborate?: string | null;
  classification?: string | null;
  averageRating?: number | null;
  ratingsCount?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  scores?: Record<string, unknown>[] | null;
};

export class WineApiError extends Error {
  constructor(public readonly status: number) {
    super(`wineapi.io HTTP ${status}`);
  }
}

export const wineApiEnabled = env.wineApiKey !== null;

const searchCache = new Map<string, WineSearchResult[]>();
const detailsCache = new Map<string, WineDetails>();
let rateLimited = false;

export function isWineApiRateLimited(): boolean {
  return rateLimited;
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!env.wineApiKey) throw new WineApiError(0);
  if (rateLimited) throw new WineApiError(429);
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'X-API-Key': env.wineApiKey, Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    if (response.status === 429) rateLimited = true;
    throw new WineApiError(response.status);
  }
  return (await response.json()) as T;
}

export function wineSearchKey(query: string): string {
  return normalizeText(query);
}

export function getCachedWineSearch(query: string): WineSearchResult[] | undefined {
  return searchCache.get(wineSearchKey(query));
}

export async function searchWines(query: string, signal?: AbortSignal): Promise<WineSearchResult[]> {
  const key = wineSearchKey(query);
  const cached = searchCache.get(key);
  if (cached) return cached;
  const data = await request<{ results?: unknown }>(
    `/wines/search?q=${encodeURIComponent(query.trim())}&limit=${SEARCH_LIMIT}`,
    signal,
  );
  const raw = Array.isArray(data.results) ? (data.results as Partial<WineSearchResult>[]) : [];
  const results = raw
    .filter((entry): entry is WineSearchResult => typeof entry.id === 'string' && typeof entry.name === 'string')
    .slice(0, SEARCH_LIMIT)
    .map((entry) => ({
      id: entry.id,
      name: entry.name.trim(),
      type: typeof entry.type === 'string' ? entry.type : null,
      winery: typeof entry.winery === 'string' ? entry.winery : null,
      region: typeof entry.region === 'string' ? entry.region : null,
      country: typeof entry.country === 'string' ? entry.country : null,
      vintage: typeof entry.vintage === 'number' ? entry.vintage : null,
    }));
  searchCache.set(key, results);
  return results;
}

export async function getWineDetails(id: string): Promise<WineDetails> {
  const cached = detailsCache.get(id);
  if (cached) return cached;
  const details = await request<WineDetails>(`/wines/${encodeURIComponent(id)}`);
  detailsCache.set(id, details);
  return details;
}

const TYPE_LABELS: Record<string, string> = {
  red: 'Rouge',
  white: 'Blanc',
  rose: 'Rosé',
  'rosé': 'Rosé',
  sparkling: 'Effervescent',
  dessert: 'Liquoreux',
  sweet: 'Liquoreux',
  fortified: 'Muté',
  orange: 'Orange',
};

export function wineTypeLabel(type: string | null | undefined): string | null {
  if (!type) return null;
  return TYPE_LABELS[type.trim().toLowerCase()] ?? null;
}

/** "Domaine · Région · Pays · Rouge · 2019", skipping missing parts. */
export function describeWineResult(result: WineSearchResult): string {
  return [
    result.winery,
    result.region,
    result.country,
    wineTypeLabel(result.type),
    result.vintage ? String(result.vintage) : null,
  ]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join(' · ');
}

const FOOD_LABELS: Record<string, string> = {
  beef: 'bœuf',
  lamb: 'agneau',
  pork: 'porc',
  poultry: 'volaille',
  game: 'gibier',
  'rich fish': 'poisson gras',
  'lean fish': 'poisson maigre',
  shellfish: 'fruits de mer',
  'soft cheese': 'fromage à pâte molle',
  'hard cheese': 'fromage à pâte dure',
  'mature and hard cheese': 'fromage affiné',
  pasta: 'pâtes',
  vegetarian: 'végétarien',
  'spicy food': 'plats épicés',
  mushrooms: 'champignons',
  'appetizers and snacks': 'apéritif',
  'sweet desserts': 'desserts',
  'fruity desserts': 'desserts fruités',
  'cured meat': 'charcuterie',
  veal: 'veau',
  aperitif: 'apéritif',
  'goat cheese': 'chèvre',
  'blue cheese': 'fromage bleu',
};

const MAX_GRAPES = 3;
const MAX_PAIRINGS = 5;

export function translateFood(food: string): string {
  const key = food.trim().toLowerCase().replace(/\s+/g, ' ');
  return FOOD_LABELS[key] ?? food.trim();
}

export function formatAlcohol(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${String(rounded).replace('.', ',')} %`;
}

/** Short French summary for the Détails note, e.g. "Rouge · Merlot · 13,5 % · Accords : bœuf, agneau". */
export function buildWineNote(details: WineDetails): string {
  const parts: string[] = [];
  const type = wineTypeLabel(details.type);
  if (type) parts.push(type);
  const grapes = (details.grapes ?? [])
    .map((grape) => grape?.name?.trim())
    .filter((name): name is string => !!name)
    .slice(0, MAX_GRAPES);
  if (grapes.length > 0) parts.push(grapes.join(', '));
  if (typeof details.alcoholContent === 'number' && details.alcoholContent > 0) {
    parts.push(formatAlcohol(details.alcoholContent));
  }
  const foods: string[] = [];
  for (const pairing of details.pairings ?? []) {
    const food = pairing?.food?.trim();
    if (!food) continue;
    const label = translateFood(food);
    if (!foods.includes(label)) foods.push(label);
    if (foods.length >= MAX_PAIRINGS) break;
  }
  if (foods.length > 0) parts.push(`Accords : ${foods.join(', ')}`);
  return parts.join(' · ').slice(0, CELLAR_TEXT_MAX);
}

// ---------------------------------------------------------------------------
// Snapshot stored on the cellar doc

const DESCRIPTION_MAX = 1500;
const SNAPSHOT_TEXT_MAX = 200;
const SNAPSHOT_GRAPES_MAX = 8;
const SNAPSHOT_PAIRINGS_MAX = 10;
const SNAPSHOT_SCORES_MAX = 5;

function str(value: unknown, max = SNAPSHOT_TEXT_MAX): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, max) : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nameOf(value: unknown): string | null {
  if (typeof value === 'string') return str(value);
  if (value && typeof value === 'object') return str((value as { name?: unknown }).name);
  return null;
}

function pickScore(raw: Record<string, unknown>): WineScore | null {
  const source = str(raw.source ?? raw.critic ?? raw.publication ?? raw.reviewer, 80);
  const score = str(raw.score ?? raw.points ?? raw.value ?? raw.rating, 20);
  const note = str(raw.note ?? raw.notes ?? raw.review ?? raw.comment, 300);
  if (!source && !score) return null;
  return { source, score, note };
}

/** Compact copy of the details response (well under 20 KB). */
export function buildWineSnapshot(details: WineDetails): WineSnapshot {
  const grapes: string[] = [];
  for (const grape of details.grapes ?? []) {
    const name = str(grape?.name, 60);
    if (name && !grapes.includes(name)) grapes.push(name);
    if (grapes.length >= SNAPSHOT_GRAPES_MAX) break;
  }
  const pairings: string[] = [];
  for (const pairing of details.pairings ?? []) {
    const food = str(pairing?.food, 60);
    if (food && !pairings.includes(food)) pairings.push(food);
    if (pairings.length >= SNAPSHOT_PAIRINGS_MAX) break;
  }
  const scores = (Array.isArray(details.scores) ? details.scores : [])
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map(pickScore)
    .filter((entry): entry is WineScore => entry !== null)
    .slice(0, SNAPSHOT_SCORES_MAX);
  const region = details.region && typeof details.region === 'object' ? details.region : null;
  const imageUrl = str(details.imageUrl, 500);
  return {
    name: str(details.name) ?? '',
    vintage: num(details.vintage),
    type: str(details.type, 30),
    body: str(details.body, 40),
    acidity: str(details.acidity, 40),
    elaborate: str(details.elaborate, 120),
    classification: str(details.classification, 120),
    averageRating: num(details.averageRating),
    ratingsCount: num(details.ratingsCount),
    wineryName: nameOf(details.winery),
    regionName: nameOf(region),
    country: str(region?.country, 80),
    appellation: nameOf(details.appellation),
    grapes,
    alcoholContent: num(details.alcoholContent),
    description: str(details.description, DESCRIPTION_MAX),
    imageUrl: imageUrl && /^https:\/\//.test(imageUrl) ? imageUrl : null,
    pairings,
    scores,
    fetchedAt: new Date().toISOString(),
  };
}

/** Fetches (cached) details and returns the snapshot to store. */
export async function fetchWineSnapshot(id: string): Promise<WineSnapshot> {
  return buildWineSnapshot(await getWineDetails(id));
}

// ---------------------------------------------------------------------------
// French labels for the wine sheet

const BODY_LABELS: { match: RegExp; label: string; level: number }[] = [
  { match: /very\s*full/i, label: 'Très corsé', level: 4 },
  { match: /full/i, label: 'Corsé', level: 3 },
  { match: /medium/i, label: 'Moyennement corsé', level: 2 },
  { match: /very\s*light/i, label: 'Très léger', level: 1 },
  { match: /light/i, label: 'Léger', level: 1 },
];

/** Body → French label + level 1–4 (null when unknown). */
export function wineBodyInfo(body: string | null | undefined): { label: string; level: number } | null {
  if (!body) return null;
  const hit = BODY_LABELS.find((entry) => entry.match.test(body));
  return hit ? { label: hit.label, level: hit.level } : null;
}

/** Acidity → French label + level 1–3 (null when unknown). */
export function wineAcidityInfo(acidity: string | null | undefined): { label: string; level: number } | null {
  if (!acidity) return null;
  const key = acidity.trim().toLowerCase();
  if (key.startsWith('high')) return { label: 'Vive', level: 3 };
  if (key.startsWith('medium')) return { label: 'Moyenne', level: 2 };
  if (key.startsWith('low')) return { label: 'Faible', level: 1 };
  return null;
}

/** "Assemblage/Bordeaux Red Blend" → "Assemblage · Bordeaux Red Blend", "Varietal/100%" → "Monocépage". */
export function wineElaborateLabel(elaborate: string | null | undefined): string | null {
  if (!elaborate) return null;
  const [head, ...rest] = elaborate.split('/');
  const tail = rest.join('/').trim();
  const kind = head.trim().toLowerCase();
  if (kind.startsWith('varietal')) {
    return tail && !/^\d+\s*%$/.test(tail) ? `Monocépage · ${tail}` : 'Monocépage';
  }
  if (kind.startsWith('assemblage') || kind.startsWith('blend')) {
    return tail ? `Assemblage · ${tail}` : 'Assemblage';
  }
  return elaborate.trim();
}

/** 4.6 → "4,6". */
export function formatDecimal(value: number): string {
  return String(Math.round(value * 10) / 10).replace('.', ',');
}
