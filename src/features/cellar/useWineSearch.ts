import { useEffect, useState } from 'react';

import {
  getCachedWineSearch,
  isWineApiRateLimited,
  searchWines,
  type WineSearchResult,
  wineSearchKey,
} from '@/features/cellar/wineApi';

const DEBOUNCE_MS = 700;
const MIN_QUERY_LENGTH = 3;

export const WINE_SEARCH_ERROR = 'Recherche indisponible, saisis à la main';

type State = { key: string; results: WineSearchResult[]; error: string | null };

/**
 * Debounced wineapi.io search. Frugal on purpose (100 requests/day): min 3 chars,
 * 700 ms debounce, stale requests aborted, results cached, and no search when
 * `enabled` is false or the text equals `skipText` (the wine just picked).
 */
export function useWineSearch(query: string, enabled: boolean, skipText: string | null) {
  const [state, setState] = useState<State>({ key: '', results: [], error: null });
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const input = query.trim();
  const key = wineSearchKey(input);
  const skip = skipText !== null && wineSearchKey(skipText) === key;
  const active = enabled && !skip && key.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!active) return;
    if (getCachedWineSearch(input)) return;
    if (isWineApiRateLimited()) {
      setState({ key, results: [], error: WINE_SEARCH_ERROR });
      return;
    }
    const controller = new AbortController();
    setPendingKey(key);
    const timer = setTimeout(() => {
      searchWines(input, controller.signal)
        .then((results) => {
          if (controller.signal.aborted) return;
          setState({ key, results, error: null });
          setPendingKey(null);
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          console.warn('Wine search failed', cause);
          setState({ key, results: [], error: WINE_SEARCH_ERROR });
          setPendingKey(null);
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `input` only differs from `key` by case/accents, which share one cache entry.
  }, [active, key]);

  if (!active) {
    return { results: [] as WineSearchResult[], loading: false, error: null as string | null, active };
  }
  const cached = getCachedWineSearch(input);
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
