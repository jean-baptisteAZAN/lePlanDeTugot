import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  CELLAR_NAME_MAX,
  CELLAR_TEXT_MAX,
  type CellarItem,
  type CellarKind,
  createCellarItem,
  deleteCellarItem,
} from '@/features/cellar/api';
import { type CellarSection, groupCellarItems } from '@/features/cellar/grouping';
import { useCellar } from '@/features/cellar/useCellar';
import { notifyPartnerCellar } from '@/features/push/notifyPartner';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

const KIND_OPTIONS: readonly { value: CellarKind; label: string }[] = [
  { value: 'vin', label: 'Vin' },
  { value: 'cocktail', label: 'Cocktail' },
  { value: 'boisson', label: 'Boisson' },
];

export default function CaveScreen() {
  const { user } = useAuth();
  const { items, loading, error } = useCellar();
  const { users, usersById } = useUsers();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CellarKind>('vin');
  const [category, setCategory] = useState('');
  const [pairing, setPairing] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const sections = useMemo(() => groupCellarItems(items), [items]);
  const trimmedName = name.trim();

  function resetForm() {
    setName('');
    setKind('vin');
    setCategory('');
    setPairing('');
    setNote('');
    setAdding(false);
  }

  function optional(value: string): string | null {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed.slice(0, CELLAR_TEXT_MAX) : null;
  }

  async function handleAdd() {
    if (saving || trimmedName.length === 0) return;
    setSaving(true);
    try {
      const itemName = trimmedName.slice(0, CELLAR_NAME_MAX);
      await createCellarItem({
        name: itemName,
        kind,
        category: optional(category),
        pairing: optional(pairing),
        note: optional(note),
      });
      if (user) {
        void notifyPartnerCellar(itemName, users, user.uid);
      }
      resetForm();
    } catch (cause) {
      console.warn('Cellar save failed', cause);
      Alert.alert('Oups', 'Impossible d’ajouter, réessaie.');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(item: CellarItem) {
    Alert.alert('Retirer de la cave ?', item.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => {
          deleteCellarItem(item.id).catch((cause: unknown) => {
            console.warn('Cellar delete failed', cause);
            Alert.alert('Oups', 'Suppression impossible, réessaie.');
          });
        },
      },
    ]);
  }

  function renderForm() {
    if (!adding) {
      return (
        <View style={styles.composer}>
          <Button label="Ajouter une bouteille" icon="add" onPress={() => setAdding(true)} />
        </View>
      );
    }
    return (
      <View style={styles.composer}>
        <SegmentedControl options={KIND_OPTIONS} value={kind} onChange={setKind} />
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Nom"
          placeholderTextColor={colors.inkFaint}
          maxLength={CELLAR_NAME_MAX}
        />
        <TextInput
          style={styles.input}
          value={category}
          onChangeText={setCategory}
          placeholder="Catégorie (Bordeaux rouge, Loire…)"
          placeholderTextColor={colors.inkFaint}
          maxLength={CELLAR_TEXT_MAX}
        />
        <TextInput
          style={[styles.input, styles.multiline]}
          value={pairing}
          onChangeText={setPairing}
          placeholder="Accord mets (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={CELLAR_TEXT_MAX}
          multiline
        />
        <TextInput
          style={[styles.input, styles.multiline]}
          value={note}
          onChangeText={setNote}
          placeholder="Note (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={CELLAR_TEXT_MAX}
          multiline
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={resetForm} style={styles.action} />
          <Button
            label="Ajouter"
            onPress={handleAdd}
            loading={saving}
            disabled={trimmedName.length === 0}
            style={styles.action}
          />
        </View>
      </View>
    );
  }

  function renderList() {
    if (loading) {
      return <CenteredMessage loading text="Chargement…" />;
    }
    if (error) {
      return <CenteredMessage text="Impossible de charger la cave" />;
    }
    if (sections.length === 0) {
      return <CenteredMessage text="Cave vide pour l’instant. Ajoute la première bouteille !" />;
    }
    return (
      <SectionList<CellarItem, CellarSection>
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionCount}>{section.data.length}</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.name}>{item.name}</Text>
              {item.pairing ? <Text style={styles.pairing}>Avec : {item.pairing}</Text> : null}
              {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
              <Text style={styles.meta}>{usersById[item.createdBy]?.displayName ?? '—'}</Text>
            </View>
            <Pressable
              onPress={() => confirmDelete(item)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Retirer « ${item.name} »`}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        )}
      />
    );
  }

  return (
    <View style={styles.container}>
      {renderForm()}
      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  composer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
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
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.cobalt,
  },
  sectionCount: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.inkMuted,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginRight: 4,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
  cardMain: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  pairing: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
  },
  note: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkMuted,
  },
  meta: {
    marginTop: spacing.xs,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkFaint,
  },
});
