import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CELLAR_NAME_MAX } from '@/features/cellar/api';
import { useWineSearch } from '@/features/cellar/useWineSearch';
import { describeWineResult, type WineSearchResult } from '@/features/cellar/wineApi';
import { colors, fonts, radius, spacing, stroke } from '@/theme';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  /** Called when a wineapi.io suggestion is picked (the caller sets the name, category, note…). */
  onPick: (result: WineSearchResult) => void;
  autoFocus?: boolean;
};

/**
 * "Nom" field for wines: free text with wineapi.io suggestions underneath.
 * Manual entry always works; the last row "Garder « … »" closes the list.
 */
export function WineSearchField({ value, onChangeText, onPick, autoFocus }: Props) {
  const [focused, setFocused] = useState(false);
  // Text for which the list was closed (picked or kept): no search, no list until it changes.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const { results, loading, error, active } = useWineSearch(value, true, closedFor);

  const typed = value.trim();
  const showList = focused && active;

  function pick(result: WineSearchResult) {
    const name = result.name.slice(0, CELLAR_NAME_MAX);
    setClosedFor(name);
    onPick(result);
  }

  function keep() {
    setClosedFor(value);
  }

  return (
    <View>
      <TextInput
        style={[styles.input, showList && styles.inputOpen]}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={keep}
        placeholder="Nom"
        placeholderTextColor={colors.inkFaint}
        maxLength={CELLAR_NAME_MAX}
        autoCorrect={false}
        autoFocus={autoFocus}
        returnKeyType="done"
      />
      {showList ? (
        <View style={styles.list}>
          {loading ? (
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" color={colors.inkMuted} />
              <Text style={styles.statusText}>Recherche…</Text>
            </View>
          ) : null}
          {error ? (
            <View style={styles.statusRow}>
              <Ionicons name="cloud-offline-outline" size={15} color={colors.inkMuted} />
              <Text style={styles.statusText}>{error}</Text>
            </View>
          ) : null}
          {results.map((result, index) => {
            const sub = describeWineResult(result);
            return (
              <Pressable
                key={result.id}
                onPress={() => pick(result)}
                style={({ pressed }) => [
                  styles.row,
                  (index > 0 || loading || !!error) && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={sub ? `${result.name}, ${sub}` : result.name}
              >
                <Ionicons name="wine-outline" size={15} color={colors.inkMuted} />
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {result.name}
                  </Text>
                  {sub ? (
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {sub}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          {typed.length > 0 ? (
            <Pressable
              onPress={keep}
              style={({ pressed }) => [
                styles.row,
                (results.length > 0 || loading || !!error) && styles.rowDivider,
                pressed && styles.rowPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Garder « ${typed} »`}
            >
              <Ionicons name="create-outline" size={16} color={colors.cobalt} />
              <Text style={styles.keepLabel} numberOfLines={1}>
                Garder « {typed} »
              </Text>
            </Pressable>
          ) : null}
          {results.length > 0 ? <Text style={styles.attribution}>Recherche wineapi.io</Text> : null}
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 40,
  },
  statusText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkMuted,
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
  keepLabel: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.cobalt,
  },
  attribution: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
    textAlign: 'right',
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.inkFaint,
  },
});
