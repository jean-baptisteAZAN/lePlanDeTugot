import { type CellarItem, KIND_GROUP_LABELS } from '@/features/cellar/api';

export type CellarSection = {
  title: string;
  data: CellarItem[];
};

export function groupCellarItems(items: readonly CellarItem[]): CellarSection[] {
  const sections = new Map<string, CellarItem[]>();
  for (const item of items) {
    const title = item.category?.trim() ? item.category.trim() : KIND_GROUP_LABELS[item.kind];
    const current = sections.get(title);
    if (current) {
      current.push(item);
    } else {
      sections.set(title, [item]);
    }
  }
  return [...sections.entries()]
    .map(([title, data]) => ({ title, data: data.sort((a, b) => a.name.localeCompare(b.name, 'fr')) }))
    .sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}
