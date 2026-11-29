import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CELLAR_TEXT_MAX, type CellarKind } from '@/features/cellar/api';
import { APPELLATIONS } from '@/features/cellar/appellations';
import type { CellarCategory } from '@/features/cellar/grouping';
import { matchRank, normalizeText } from '@/features/cellar/normalize';
import { colors, fonts, radius, spacing, stroke } from '@/theme';

const MAX_ROWS = 8;

type Suggestion =
  | { type: 'existing'; name: string; count: number }
  | { type: 'appellation'; name: string; region: string }
  | { type: 'create'; name: string };

type Props = {
  /** Current category text (saved as-is, trimmed, by the caller). */
  value: string;
  onChange: (value: string) => void;
  kind: CellarKind;
  /** Categories already used in the cave, most used first. */
  existing: readonly CellarCategory[];
};

function rankAndFilter<T extends { name: string }>(entries: readonly T[], query: string): T[] {
  const ranked: { entry: T; rank: number; index: number }[] = [];
  entries.forEach((entry, index) => {
    const rank = matchRank(entry.name, query);
    if (rank !== null) ranked.push({ entry, rank, index });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map(({ entry }) => entry);
}

function bottleCount(count: number): string {
  return count > 1 ? `${count} bouteilles` : '1 bouteille';
}

/**
 * Category field (appellation / domaine / région…): free text with inline suggestions
 * from the cave's own categories, the built-in appellations (wine only) and a "Créer" row.
 * Once chosen, the value is shown as a removable chip.
 */
export function CategoryPicker({ value, onChange, kind, existing }: Props) {
  const inputRef = useRef<TextInput>(null);
  const [committed, setCommitted] = useState(() => value.trim().length > 0);
  const [focused, setFocused] = useState(false);

  const query = normalizeText(value);
  const showChip = committed && value.trim().length > 0;

  const suggestions = useMemo<Suggestion[]>(() => {
    if (query.length === 0) {
      return existing.slice(0, MAX_ROWS).map((entry) => ({ type: 'existing', ...entry }));
    }
    const exact =
      existing.some((entry) => normalizeText(entry.name) === query) ||
      (kind === 'vin' && APPELLATIONS.some((entry) => normalizeText(entry.name) === query));
    const budget = exact ? MAX_ROWS : MAX_ROWS - 1;
    const rows: Suggestion[] = rankAndFilter(existing, query)
      .slice(0, budget)
      .map((entry) => ({ type: 'existing', ...entry }));
    if (kind === 'vin' && rows.length < budget) {
      const taken = new Set(existing.map((entry) => normalizeText(entry.name)));
      const appellations = rankAndFilter(APPELLATIONS, query).filter(
        (entry) => !taken.has(normalizeText(entry.name)),
      );
      for (const entry of appellations.slice(0, budget - rows.length)) {
        rows.push({ type: 'appellation', name: entry.name, region: entry.region });
      }
    }
    if (!exact) {
      rows.push({ type: 'create', name: value.trim() });
    }
    return rows;
  }, [existing, kind, query, value]);

  function choose(name: string) {
    onChange(name.trim().slice(0, CELLAR_TEXT_MAX));
    setCommitted(true);
    setFocused(false);
  }

  function clear() {
    onChange('');
    setCommitted(false);
    // Let the input mount before focusing it.
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function submitTyped() {
    if (query.length === 0) return;
    const match = existing.find((entry) => normalizeText(entry.name) === query);
    choose(match ? match.name : value);
  }

  if (showChip) {
    return (
      <View style={styles.chipRow}>
        <View style={styles.chip}>
          <Ionicons name="pricetag" size={14} color={colors.ink} />
          <Text style={styles.chipLabel} numberOfLines={1}>
            {value.trim()}
          </Text>
          <Pressable
            onPress={clear}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Retirer la catégorie « ${value.trim()} »`}
          >
            <Ionicons name="close" size={16} color={colors.ink} />
          </Pressable>
        </View>
      </View>
    );
  }

  const showSuggestions = focused && suggestions.length > 0;

  return (
    <View>
      <TextInput
        ref={inputRef}
        style={[styles.input, showSuggestions && styles.inputOpen]}
        value={value}
        onChangeText={(text) => {
          onChange(text);
          setCommitted(false);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={submitTyped}
        placeholder="Appellation / domaine (optionnel)"
        placeholderTextColor={colors.inkFaint}
        maxLength={CELLAR_TEXT_MAX}
        autoCorrect={false}
        returnKeyType="done"
      />
      {showSuggestions ? (
        <View style={styles.list}>
          {suggestions.map((suggestion, index) => (
            <Pressable
              key={`${suggestion.type}:${suggestion.name}`}
              onPress={() => choose(suggestion.name)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityLabel={
                suggestion.type === 'create' ? `Créer la catégorie « ${suggestion.name} »` : suggestion.name
              }
            >
              {suggestion.type === 'create' ? (
                <>
                  <Ionicons name="add" size={16} color={colors.cobalt} />
                  <Text style={styles.createLabel} numberOfLines={1}>
                    Créer « {suggestion.name} »
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons
                    name={suggestion.type === 'existing' ? 'pricetag-outline' : 'wine-outline'}
                    size={15}
                    color={colors.inkMuted}
                  />
                  <View style={styles.rowText}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {suggestion.name}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {suggestion.type === 'existing' ? bottleCount(suggestion.count) : suggestion.region}
                    </Text>
                  </View>
                </>
              )}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.ink,
  },
  inputOpen: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  list: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderTopWidth: 0,
    borderColor: colors.ink,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.inkFaint,
  },
  rowPressed: {
    backgroundColor: colors.paper,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
  },
  rowSub: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  createLabel: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.cobalt,
  },
  chipRow: {
    flexDirection: 'row',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.lemon,
    transform: [{ rotate: '-1.5deg' }],
  },
  chipLabel: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
});
