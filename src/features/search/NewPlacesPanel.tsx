import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { placeCityId } from '@/features/cities/cities';
import { useCities } from '@/features/cities/CitiesProvider';
import { usePlaces } from '@/features/places/PlacesProvider';
import type { Place } from '@/features/places/types';
import { RecoCard } from '@/features/recos/RecoCard';
import { fetchRecoGroups, pickRecoSources, type RecoGroup } from '@/features/recos/recos';
import { DiscoveryPanel } from '@/features/search/DiscoveryPanel';
import { colors, fonts, spacing } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

export function NewPlacesPanel() {
  const { user } = useAuth();
  const { places, loading: placesLoading } = usePlaces();
  const { activeCity } = useCities();
  const [groups, setGroups] = useState<RecoGroup[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const requestId = useRef(0);
  const latest = useRef<{ sources: Place[]; places: Place[] }>({ sources: [], places: [] });

  const sources = useMemo(() => pickRecoSources(places, activeCity.id), [places, activeCity.id]);
  const sourceKey = sources
    .map((source) => source.id)
    .sort()
    .join('|');

  useEffect(() => {
    latest.current = { sources, places };
  });

  const load = useCallback(async (isRefresh: boolean) => {
    const { sources: currentSources, places: currentPlaces } = latest.current;
    const id = requestId.current + 1;
    requestId.current = id;

    if (currentSources.length === 0) {
      setGroups([]);
      setLoadState('ready');
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoadState('loading');
      setGroups([]);
    }

    const knownIds = new Set(currentPlaces.flatMap((place) => (place.googlePlaceId ? [place.googlePlaceId] : [])));
    try {
      const next = await fetchRecoGroups(currentSources, knownIds);
      if (requestId.current !== id) return;
      setGroups(next);
      setLoadState('ready');
    } catch {
      if (requestId.current !== id) return;
      setLoadState('error');
    } finally {
      if (requestId.current === id) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (placesLoading) return;
    void load(false);
  }, [placesLoading, sourceKey, load]);

  if (!user) {
    return null;
  }

  const myUid = user.uid;
  const canRefresh = !placesLoading && sources.length > 0;

  function renderRecos() {
    if (placesLoading || (sources.length > 0 && loadState === 'loading')) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.message}>On cherche des lieux dans le même genre…</Text>
        </View>
      );
    }
    if (sources.length === 0) {
      return <Text style={styles.message}>Mets 5 étoiles à un lieu pour avoir des recos dans le même genre.</Text>;
    }
    if (loadState === 'error') {
      return <Text style={styles.message}>Recos indisponibles. Tire vers le bas pour réessayer.</Text>;
    }
    if (groups.length === 0) {
      return <Text style={styles.message}>Pas de nouvelle reco pour l’instant. Tire vers le bas pour réessayer.</Text>;
    }
    return groups.map((group) => (
      <View key={group.source.id} style={styles.group}>
        <Text style={styles.because}>Parce que vous avez adoré</Text>
        <Text style={styles.sourceName}>{group.source.name}</Text>
        {group.recos.map((reco) => (
          <RecoCard key={reco.place.googlePlaceId} reco={reco} myUid={myUid} cityId={placeCityId(group.source)} />
        ))}
      </View>
    ));
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        canRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.ink} />
        ) : undefined
      }
    >
      <DiscoveryPanel />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Dans le style de vos coups de cœur</Text>
        <Text style={styles.city}>Dans {activeCity.name}</Text>
        {renderRecos()}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  section: {
    marginTop: spacing.xl * 2,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
  },
  city: {
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.inkMuted,
  },
  loading: {
    alignItems: 'center',
    gap: spacing.md,
  },
  message: {
    marginTop: spacing.lg,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  group: {
    marginBottom: spacing.xl,
  },
  because: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.inkMuted,
  },
  sourceName: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.cobalt,
  },
});
