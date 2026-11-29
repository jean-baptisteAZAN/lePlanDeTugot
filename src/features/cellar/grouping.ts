import { type CellarItem, KIND_GROUP_LABELS } from '@/features/cellar/api';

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

/**
 * Groups the bottles still to drink by legacy category when present, otherwise by kind
 * (new items have `category: null`). Drunk items go to a single trailing section,
 * whose data is empty while collapsed.
 */
export function groupCellarItems(items: readonly CellarItem[], showDrunk: boolean): CellarSection[] {
  const groups = new Map<string, CellarItem[]>();
  const drunk: CellarItem[] = [];
  for (const item of items) {
    if (item.drunk) {
      drunk.push(item);
      continue;
    }
    const title = item.category?.trim() ? item.category.trim() : KIND_GROUP_LABELS[item.kind];
    const current = groups.get(title);
    if (current) {
      current.push(item);
    } else {
      groups.set(title, [item]);
    }
  }
  const sections: CellarSection[] = [...groups.entries()]
    .map(([title, data]) => ({ key: `group:${title}`, title, data: data.sort(byName), count: data.length, drunk: false }))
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
