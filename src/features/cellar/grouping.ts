import { type CellarItem, KIND_GROUP_LABELS } from '@/features/cellar/api';
import { normalizeText } from '@/features/cellar/normalize';

export type CellarSection = {
  key: string;
  title: string;
  data: CellarItem[];
  /** Number of items in the section, even when collapsed (data empty). */
  count: number;
  /** True for the trailing "Déjà bus" section. */
  drunk: boolean;
};

const byName = (a: CellarItem, b: CellarItem) => a.name.localeCompare(b.name, 'fr');

export type CellarCategory = { name: string; count: number };

/**
 * Distinct categories used in the cave (case/accent-insensitive), most used first.
 * The display name is the most frequent spelling.
 */
export function collectCellarCategories(items: readonly CellarItem[]): CellarCategory[] {
  const byKey = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const item of items) {
    const name = item.category?.trim();
    if (!name) continue;
    const key = normalizeText(name);
    let entry = byKey.get(key);
    if (!entry) {
      entry = { count: 0, spellings: new Map() };
      byKey.set(key, entry);
    }
    entry.count += 1;
    entry.spellings.set(name, (entry.spellings.get(name) ?? 0) + 1);
  }
  return [...byKey.values()]
    .map(({ count, spellings }) => ({ name: mostFrequent(spellings), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}

function mostFrequent(spellings: Map<string, number>): string {
  let best = '';
  let bestCount = -1;
  for (const [name, count] of spellings) {
    if (count > bestCount) {
      best = name;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Groups the bottles still to drink by category when set, otherwise by kind. Categories that
 * differ only by case/accents share a section, titled with the most frequent spelling.
 * Drunk items go to a single trailing section, whose data is empty while collapsed.
 */
export function groupCellarItems(items: readonly CellarItem[], showDrunk: boolean): CellarSection[] {
  const groups = new Map<string, { data: CellarItem[]; spellings: Map<string, number> }>();
  const drunk: CellarItem[] = [];
  for (const item of items) {
    if (item.drunk) {
      drunk.push(item);
      continue;
    }
    const category = item.category?.trim();
    const title = category ? category : KIND_GROUP_LABELS[item.kind];
    const key = category ? `cat:${normalizeText(category)}` : `kind:${item.kind}`;
    let group = groups.get(key);
    if (!group) {
      group = { data: [], spellings: new Map() };
      groups.set(key, group);
    }
    group.data.push(item);
    group.spellings.set(title, (group.spellings.get(title) ?? 0) + 1);
  }
  const sections: CellarSection[] = [...groups.entries()]
    .map(([key, { data, spellings }]) => ({
      key: `group:${key}`,
      title: mostFrequent(spellings),
      data: data.sort(byName),
      count: data.length,
      drunk: false,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  if (drunk.length > 0) {
    sections.push({
      key: 'drunk',
      title: `Déjà bus (${drunk.length})`,
      data: showDrunk ? drunk.sort(byName) : [],
      count: drunk.length,
      drunk: true,
    });
  }
  return sections;
}
