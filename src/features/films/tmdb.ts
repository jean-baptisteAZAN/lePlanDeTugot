import type { FilmMediaType } from '@/features/films/api';
import { env } from '@/lib/env';

export type FilmSearchResult = {
  tmdbId: number;
  mediaType: FilmMediaType;
  title: string;
  year: number | null;
  posterUrl: string | null;
  overview: string | null;
};

type TmdbMultiResult = {
  id?: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
};

type TmdbMultiResponse = {
  results?: TmdbMultiResult[];
};

const SEARCH_URL = 'https://api.themoviedb.org/3/search/multi';
const POSTER_BASE = 'https://image.tmdb.org/t/p/w342';
const MAX_RESULTS = 8;
const V3_KEY_PATTERN = /^[0-9a-f]{32}$/i;

const cache = new Map<string, FilmSearchResult[]>();

export const tmdbEnabled = env.tmdbToken !== null;

export function filmSearchKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getCachedFilmSearch(query: string): FilmSearchResult[] | undefined {
  return cache.get(filmSearchKey(query));
}

function parseYear(date: string | undefined): number | null {
  if (!date) return null;
  const year = Number.parseInt(date.slice(0, 4), 10);
  return Number.isFinite(year) && year > 1800 ? year : null;
}

function toResult(item: TmdbMultiResult): FilmSearchResult | null {
  if (typeof item.id !== 'number') return null;
  if (item.media_type !== 'movie' && item.media_type !== 'tv') return null;
  const isMovie = item.media_type === 'movie';
  const title = (isMovie ? item.title : item.name)?.trim();
  if (!title) return null;
  const overview = item.overview?.trim();
  return {
    tmdbId: item.id,
    mediaType: item.media_type,
    title,
    year: parseYear(isMovie ? item.release_date : item.first_air_date),
    posterUrl: item.poster_path ? `${POSTER_BASE}${item.poster_path}` : null,
    overview: overview ? overview : null,
  };
}

/** TMDB multi search (movies + TV, persons dropped). Throws when TMDB is not configured or fails. */
export async function searchFilms(query: string, signal: AbortSignal): Promise<FilmSearchResult[]> {
  const token = env.tmdbToken;
  if (!token) {
    throw new Error('TMDB not configured');
  }
  const key = filmSearchKey(query);
  const cached = cache.get(key);
  if (cached) return cached;

  const params = new URLSearchParams({ query: query.trim(), language: 'fr-FR', include_adult: 'false', page: '1' });
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (V3_KEY_PATTERN.test(token)) {
    params.set('api_key', token);
  } else {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${SEARCH_URL}?${params.toString()}`, { headers, signal });
  if (!response.ok) {
    throw new Error(`TMDB search failed (${response.status})`);
  }
  const json = (await response.json()) as TmdbMultiResponse;
  const results = (json.results ?? [])
    .map(toResult)
    .filter((result): result is FilmSearchResult => result !== null)
    .slice(0, MAX_RESULTS);
  cache.set(key, results);
  return results;
}

export function mediaLabel(mediaType: FilmMediaType): string {
  return mediaType === 'tv' ? 'Série' : 'Film';
}

export function describeFilm(film: { mediaType: FilmMediaType; year: number | null }): string {
  return film.year ? `${mediaLabel(film.mediaType)} · ${film.year}` : mediaLabel(film.mediaType);
}
