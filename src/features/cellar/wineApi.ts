import { CELLAR_TEXT_MAX } from '@/features/cellar/api';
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

function translateFood(food: string): string {
  const key = food.trim().toLowerCase().replace(/\s+/g, ' ');
  return FOOD_LABELS[key] ?? food.trim();
}

function formatAlcohol(value: number): string {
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
