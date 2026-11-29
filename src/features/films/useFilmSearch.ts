import { useEffect, useState } from 'react';

import { type FilmSearchResult, filmSearchKey, getCachedFilmSearch, searchFilms, tmdbEnabled } from '@/features/films/tmdb';

const DEBOUNCE_MS = 500;
const MIN_QUERY_LENGTH = 2;

export const FILM_SEARCH_ERROR = 'Recherche indisponible, ajoute sans fiche';

type State = { key: string; results: FilmSearchResult[]; error: string | null };

/** Debounced TMDB search: min 2 chars, 500 ms debounce, stale requests aborted, results cached. */
export function useFilmSearch(query: string, enabled: boolean) {
  const [state, setState] = useState<State>({ key: '', results: [], error: null });
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const input = query.trim();
  const key = filmSearchKey(input);
  const active = tmdbEnabled && enabled && key.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!active) return;
    if (getCachedFilmSearch(input)) return;
    const controller = new AbortController();
    setPendingKey(key);
    const timer = setTimeout(() => {
      searchFilms(input, controller.signal)
        .then((results) => {
          if (controller.signal.aborted) return;
          setState({ key, results, error: null });
          setPendingKey(null);
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          console.warn('Film search failed', cause);
          setState({ key, results: [], error: FILM_SEARCH_ERROR });
          setPendingKey(null);
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `input` only differs from `key` by case/spacing, which share one cache entry.
  }, [active, key]);

  if (!active) {
    return { results: [] as FilmSearchResult[], loading: false, error: null as string | null, active };
  }
  const cached = getCachedFilmSearch(input);
  if (cached) {
    return { results: cached, loading: false, error: null as string | null, active };
  }
  const settled = state.key === key;
  return {
    results: settled ? state.results : [],
    loading: pendingKey === key && !settled,
    error: settled ? state.error : null,
    active,
  };
}
