import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { linkCellarWine } from '@/features/cellar/api';
import { CellarEditForm } from '@/features/cellar/CellarEditForm';
import { collectCellarCategories } from '@/features/cellar/grouping';
import { useCellar } from '@/features/cellar/useCellar';
import { fetchWineSnapshot, type WineSearchResult, wineApiEnabled } from '@/features/cellar/wineApi';
import { WineSearchField } from '@/features/cellar/WineSearchField';
import { SheetCard, WineDetailsSections, WineHeader } from '@/features/cellar/WineSheet';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, spacing } from '@/theme';

type FetchState = 'idle' | 'loading' | 'error';

export default function CellarItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items, loading, error } = useCellar();
  const { usersById } = useUsers();
  const item = items.find((entry) => entry.id === id);
  const categories = useMemo(() => collectCellarCategories(items), [items]);
  const [editing, setEditing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [fetchState, setFetchState] = useState<FetchState>('idle');
  // wineApiIds already auto-fetched on this screen (one call per wine, never a loop).
  const attempted = useRef(new Set<string>());

  const missingSnapshotId = item && item.wineApiId && !item.wine ? item.wineApiId : null;

  async function loadSnapshot(itemId: string, wineApiId: string) {
    setFetchState('loading');
    try {
      const wine = await fetchWineSnapshot(wineApiId);
      await linkCellarWine(itemId, wineApiId, wine);
      setFetchState('idle');
    } catch (cause) {
      console.warn('Wine snapshot fetch failed', cause);
      setFetchState('error');
    }
  }

  useEffect(() => {
    if (!item || !missingSnapshotId || !wineApiEnabled) return;
    if (attempted.current.has(missingSnapshotId)) return;
    attempted.current.add(missingSnapshotId);
    void loadSnapshot(item.id, missingSnapshotId);
    // Only re-run when the item or its missing link changes.
  }, [item?.id, missingSnapshotId]);

  if (!item) {
    if (loading) return <CenteredMessage loading text="Chargement…" />;
    if (error) return <CenteredMessage text="Impossible de charger la cave" />;
    return <CenteredMessage text="Cette bouteille n’est plus dans la cave" />;
  }

  const itemId = item.id;
  const canFindWine = item.kind === 'vin' && wineApiEnabled && !item.wineApiId;

  function startSearch() {
    setQuery(item?.name ?? '');
    setSearching(true);
  }

  async function handlePick(result: WineSearchResult) {
    setSearching(false);
    setFetchState('loading');
    try {
      const wine = await fetchWineSnapshot(result.id);
      await linkCellarWine(itemId, result.id, wine);
      setFetchState('idle');
    } catch (cause) {
      console.warn('Wine link failed', cause);
      setFetchState('idle');
      Alert.alert('Oups', 'Impossible de récupérer la fiche, réessaie plus tard.');
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: item.name }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {editing ? (
          <CellarEditForm
            item={item}
            categories={categories}
            onDone={() => setEditing(false)}
            onDeleting={() => router.back()}
          />
        ) : (
          <>
            <WineHeader item={item} author={usersById[item.createdBy]?.displayName} />
            <Button label="Modifier" icon="create-outline" variant="secondary" onPress={() => setEditing(true)} />
          </>
        )}

        {fetchState === 'loading' ? (
          <View style={styles.status}>
            <ActivityIndicator color={colors.inkMuted} />
            <Text style={styles.statusText}>Récupération de la fiche…</Text>
          </View>
        ) : null}
        {fetchState === 'error' && missingSnapshotId ? (
          <View style={styles.status}>
            <Ionicons name="cloud-offline-outline" size={16} color={colors.inkMuted} />
            <Text style={styles.statusText}>Fiche indisponible pour l’instant.</Text>
            <Button
              label="Réessayer"
              variant="secondary"
              onPress={() => void loadSnapshot(itemId, missingSnapshotId)}
            />
          </View>
        ) : null}

        {item.wine ? <WineDetailsSections wine={item.wine} /> : null}

        {item.note || item.pairing ? (
          <SheetCard label="Nos notes">
            {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
            {item.pairing ? <Text style={styles.note}>Avec : {item.pairing}</Text> : null}
          </SheetCard>
        ) : null}

        {canFindWine && fetchState !== 'loading' ? (
          searching ? (
            <SheetCard label="Trouver la fiche du vin">
              <WineSearchField value={query} onChangeText={setQuery} onPick={(result) => void handlePick(result)} autoFocus />
              <Button label="Annuler" variant="secondary" onPress={() => setSearching(false)} />
            </SheetCard>
          ) : (
            <Button label="Trouver la fiche du vin" icon="search" onPress={startSearch} />
          )
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statusText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.inkMuted,
  },
  note: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
});
