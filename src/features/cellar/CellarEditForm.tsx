import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import {
  CELLAR_NAME_MAX,
  CELLAR_TEXT_MAX,
  type CellarItem,
  type CellarKind,
  deleteCellarItem,
  updateCellarItem,
} from '@/features/cellar/api';
import { CategoryPicker } from '@/features/cellar/CategoryPicker';
import type { CellarCategory } from '@/features/cellar/grouping';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

export const CELLAR_KIND_OPTIONS: readonly { value: CellarKind; label: string }[] = [
  { value: 'vin', label: 'Vin' },
  { value: 'cocktail', label: 'Cocktail' },
  { value: 'boisson', label: 'Boisson' },
];

export const CELLAR_DETAILS_PLACEHOLDER = 'Détails (appellation, accord, note…)';

type Props = {
  item: CellarItem;
  categories: readonly CellarCategory[];
  onDone: () => void;
  /** Called right before the delete request is sent (the caller can leave the screen). */
  onDeleting: () => void;
};

/** Edit card for a cellar item (name, kind, category, note) with delete + confirmation. */
export function CellarEditForm({ item, categories, onDone, onDeleting }: Props) {
  const [draft, setDraft] = useState({
    name: item.name,
    kind: item.kind,
    category: item.category ?? '',
    note: item.note ?? '',
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    const name = draft.name.trim();
    if (saving || name.length === 0) return;
    setSaving(true);
    try {
      await updateCellarItem(item.id, {
        name,
        kind: draft.kind,
        category: draft.category.trim() || null,
        note: draft.note.trim() || null,
      });
      onDone();
    } catch (cause) {
      console.warn('Cellar update failed', cause);
      Alert.alert('Oups', 'Impossible d’enregistrer, réessaie.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Retirer de la cave ?', item.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => {
          onDeleting();
          deleteCellarItem(item.id).catch((cause: unknown) => {
            console.warn('Cellar delete failed', cause);
            Alert.alert('Oups', 'Suppression impossible, réessaie.');
          });
        },
      },
    ]);
  }

  return (
    <View style={styles.card}>
      <SegmentedControl
        options={CELLAR_KIND_OPTIONS}
        value={draft.kind}
        onChange={(value) => setDraft((current) => ({ ...current, kind: value }))}
      />
      <TextInput
        style={styles.input}
        value={draft.name}
        onChangeText={(value) => setDraft((current) => ({ ...current, name: value }))}
        placeholder="Nom"
        placeholderTextColor={colors.inkFaint}
        maxLength={CELLAR_NAME_MAX}
      />
      <CategoryPicker
        value={draft.category}
        onChange={(value) => setDraft((current) => ({ ...current, category: value }))}
        kind={draft.kind}
        existing={categories}
      />
      <TextInput
        style={[styles.input, styles.multiline]}
        value={draft.note}
        onChangeText={(value) => setDraft((current) => ({ ...current, note: value }))}
        placeholder={CELLAR_DETAILS_PLACEHOLDER}
        placeholderTextColor={colors.inkFaint}
        maxLength={CELLAR_TEXT_MAX}
        multiline
      />
      <View style={styles.actions}>
        <Button label="Annuler" variant="secondary" onPress={onDone} style={styles.action} />
        <Button
          label="Enregistrer"
          onPress={() => void save()}
          loading={saving}
          disabled={draft.name.trim().length === 0}
          style={styles.action}
        />
      </View>
      <Pressable
        onPress={confirmDelete}
        hitSlop={8}
        style={styles.deleteLink}
        accessibilityRole="button"
        accessibilityLabel={`Retirer « ${item.name} » de la cave`}
      >
        <Ionicons name="trash-outline" size={16} color={colors.danger} />
        <Text style={styles.deleteText}>Retirer de la cave</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    marginRight: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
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
  multiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
  deleteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  deleteText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.danger,
  },
});
