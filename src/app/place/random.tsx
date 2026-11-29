import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/SegmentedControl';
import { IdeasPanel } from '@/features/places/IdeasPanel';
import { NewPlacesPanel } from '@/features/search/NewPlacesPanel';
import { colors, spacing } from '@/theme';

type Mode = 'ideas' | 'new';

const MODE_OPTIONS: readonly { value: Mode; label: string }[] = [
  { value: 'ideas', label: 'Nos idées' },
  { value: 'new', label: 'Nouveau' },
];

export default function RandomPlaceScreen() {
  const [mode, setMode] = useState<Mode>('ideas');

  return (
    <View style={styles.container}>
      <View style={styles.mode}>
        <SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />
      </View>
      {mode === 'new' ? (
        <NewPlacesPanel />
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <IdeasPanel />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  mode: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
});
