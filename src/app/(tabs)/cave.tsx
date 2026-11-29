import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CheckBox } from '@/components/CheckBox';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  CELLAR_NAME_MAX,
  CELLAR_TEXT_MAX,
  type CellarItem,
  type CellarKind,
  createCellarItem,
  setCellarDrunk,
  type WineSnapshot,
} from '@/features/cellar/api';
import { CELLAR_DETAILS_PLACEHOLDER, CELLAR_KIND_OPTIONS } from '@/features/cellar/CellarEditForm';
import { CategoryPicker } from '@/features/cellar/CategoryPicker';
import { type CellarSection, collectCellarCategories, groupCellarItems } from '@/features/cellar/grouping';
import { useCellar } from '@/features/cellar/useCellar';
import { normalizeText } from '@/features/cellar/normalize';
import {
  buildWineNote,
  buildWineSnapshot,
  getWineDetails,
  type WineSearchResult,
  wineApiEnabled,
} from '@/features/cellar/wineApi';
import { WineSearchField } from '@/features/cellar/WineSearchField';
import { notifyPartnerCellar } from '@/features/push/notifyPartner';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

const KIND_OPTIONS = CELLAR_KIND_OPTIONS;
const DETAILS_PLACEHOLDER = CELLAR_DETAILS_PLACEHOLDER;
/** Max wait for the picked wine's details when saving before falling back to the id only. */
const SNAPSHOT_WAIT_MS = 4000;

/** Wine picked in the add form: its id and the in-flight details request (resolves null on failure). */
type PickedWine = { id: string; name: string; snapshot: Promise<WineSnapshot | null> };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

export default function CaveScreen() {
  const { user } = useAuth();
  const { items, loading, error } = useCellar();
  const { users, usersById } = useUsers();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CellarKind>('vin');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDrunk, setShowDrunk] = useState(false);
  // Remounts the CategoryPicker so a category set by a wine pick shows as a chip.
  const [categoryKey, setCategoryKey] = useState(0);
  // Latest form values for async callbacks (wine details), and a token to ignore stale picks.
  const formRef = useRef({ note, category });
  formRef.current = { note, category };
  const pickToken = useRef(0);
  const pickedWine = useRef<PickedWine | null>(null);

  const sections = useMemo(() => groupCellarItems(items, showDrunk), [items, showDrunk]);
  const categories = useMemo(() => collectCellarCategories(items), [items]);
  const trimmedName = name.trim();

  function resetForm() {
    setName('');
    setKind('vin');
    setCategory('');
    setNote('');
    setShowDetails(false);
    setAdding(false);
    pickToken.current += 1;
    pickedWine.current = null;
  }

  function handleWinePick(result: WineSearchResult) {
    setName(result.name.slice(0, CELLAR_NAME_MAX));
    const region = result.region?.trim();
    if (region && formRef.current.category.trim().length === 0) {
      setCategory(region.slice(0, CELLAR_TEXT_MAX));
      setCategoryKey((current) => current + 1);
    }
    const token = ++pickToken.current;
    const request = getWineDetails(result.id);
    pickedWine.current = {
      id: result.id,
      name: result.name.slice(0, CELLAR_NAME_MAX),
      snapshot: request.then((details) => buildWineSnapshot(details), () => null),
    };
    request
      .then((details) => {
        if (token !== pickToken.current || formRef.current.note.trim().length > 0) return;
        const line = buildWineNote(details);
        if (line.length === 0) return;
        setNote(line);
        setShowDetails(true);
      })
      .catch((cause: unknown) => {
        // Name/category are already set; the note just stays empty.
        console.warn('Wine details failed', cause);
      });
  }

  async function handleAdd() {
    if (saving || trimmedName.length === 0) return;
    setSaving(true);
    try {
      const itemName = trimmedName.slice(0, CELLAR_NAME_MAX);
      // Keep the wineapi.io link only if the name still refers to the picked wine.
      const picked = pickedWine.current;
      const linked =
        kind === 'vin' && picked && normalizeText(itemName).includes(normalizeText(picked.name)) ? picked : null;
      const wine = linked ? await withTimeout(linked.snapshot, SNAPSHOT_WAIT_MS) : null;
      await createCellarItem({
        name: itemName,
        kind,
        category: category.trim() || null,
        note: note.trim() || null,
        wineApiId: linked?.id ?? null,
        wine,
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

  function toggleDrunk(item: CellarItem) {
    setCellarDrunk(item.id, !item.drunk).catch((cause: unknown) => {
      console.warn('Cellar drunk toggle failed', cause);
      Alert.alert('Oups', 'Impossible de mettre à jour, réessaie.');
    });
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
        {kind === 'vin' && wineApiEnabled ? (
          <WineSearchField value={name} onChangeText={setName} onPick={handleWinePick} autoFocus />
        ) : (
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Nom"
            placeholderTextColor={colors.inkFaint}
            maxLength={CELLAR_NAME_MAX}
            autoFocus
          />
        )}
        <CategoryPicker
          key={categoryKey}
          value={category}
          onChange={setCategory}
          kind={kind}
          existing={categories}
        />
        {showDetails ? (
          <TextInput
            style={[styles.input, styles.multiline]}
            value={note}
            onChangeText={setNote}
            placeholder={DETAILS_PLACEHOLDER}
            placeholderTextColor={colors.inkFaint}
            maxLength={CELLAR_TEXT_MAX}
            multiline
          />
        ) : (
          <Pressable
            onPress={() => setShowDetails(true)}
            hitSlop={8}
            style={styles.detailsToggle}
            accessibilityRole="button"
            accessibilityLabel="Ajouter des détails"
          >
            <Text style={styles.detailsToggleText}>+ Détails</Text>
          </Pressable>
        )}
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

  function renderCard(item: CellarItem) {
    return (
      <View style={[styles.card, item.drunk && styles.cardDrunk]}>
        <CheckBox
          checked={item.drunk}
          onPress={() => toggleDrunk(item)}
          accessibilityLabel={`« ${item.name} » bu`}
        />
        <Pressable
          style={styles.cardMain}
          onPress={() => router.push({ pathname: '/cellar/[id]', params: { id: item.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Voir la fiche de « ${item.name} »`}
        >
          <Text style={[styles.name, item.drunk && styles.nameDrunk]}>{item.name}</Text>
          {item.pairing ? <Text style={styles.pairing}>Avec : {item.pairing}</Text> : null}
          {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
          <Text style={styles.meta}>{usersById[item.createdBy]?.displayName ?? '—'}</Text>
        </Pressable>
        <Ionicons name="chevron-forward" size={18} color={colors.inkFaint} />
      </View>
    );
  }

  function renderSectionHeader(section: CellarSection) {
    if (section.drunk) {
      return (
        <Pressable
          style={styles.sectionHeader}
          onPress={() => setShowDrunk((current) => !current)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showDrunk }}
          accessibilityLabel={section.title}
        >
          <Text style={[styles.sectionTitle, styles.sectionTitleDrunk]}>{section.title}</Text>
          <Ionicons name={showDrunk ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkMuted} />
        </Pressable>
      );
    }
    return (
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <Text style={styles.sectionCount}>{section.count}</Text>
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
        renderSectionHeader={({ section }) => renderSectionHeader(section)}
        renderItem={({ item }) => renderCard(item)}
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
  detailsToggle: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  detailsToggleText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.cobalt,
  },
  sectionTitleDrunk: {
    color: colors.inkMuted,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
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
  cardDrunk: {
    opacity: 0.55,
  },
  nameDrunk: {
    textDecorationLine: 'line-through',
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
