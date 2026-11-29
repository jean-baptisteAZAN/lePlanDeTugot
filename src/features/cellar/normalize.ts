/** Lowercase, accent-free, single-spaced form used to compare categories and search queries. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Match rank of `query` (already normalized) in `target`: 0 = prefix, 1 = word start,
 * 2 = substring, null = no match.
 */
export function matchRank(target: string, query: string): number | null {
  if (query.length === 0) return 0;
  const normalized = normalizeText(target);
  if (normalized.startsWith(query)) return 0;
  const words = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  if (words.some((word) => word.startsWith(query))) return 1;
  // Also allow word-start matches ignoring hyphens/apostrophes in the query ("saint em" → "saint-emilion").
  const loose = normalized.replace(/[^a-z0-9]+/g, ' ');
  const looseQuery = query.replace(/[^a-z0-9]+/g, ' ').trim();
  if (looseQuery.length > 0 && (loose.startsWith(looseQuery) || loose.includes(` ${looseQuery}`))) return 1;
  if (normalized.includes(query) || (looseQuery.length > 0 && loose.includes(looseQuery))) return 2;
  return null;
}
