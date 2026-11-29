import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SegmentedControl } from '@/components/SegmentedControl';
import { FilmsPanel } from '@/features/films/FilmsPanel';
import { VideosPanel } from '@/features/videos/VideosPanel';
import { colors, spacing } from '@/theme';

type Segment = 'videos' | 'films';

const SEGMENT_OPTIONS = [
  { value: 'videos', label: 'Vidéos' },
  { value: 'films', label: 'Films' },
] as const satisfies readonly { value: Segment; label: string }[];

export default function MediasScreen() {
  const [segment, setSegment] = useState<Segment>('videos');

  return (
    <View style={styles.container}>
      <View style={styles.segment}>
        <SegmentedControl options={SEGMENT_OPTIONS} value={segment} onChange={setSegment} />
      </View>
      {segment === 'videos' ? <VideosPanel /> : <FilmsPanel />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  segment: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
});
