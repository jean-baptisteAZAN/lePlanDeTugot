import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing, stroke } from '@/theme';

export type StripItem = {
  key: string;
  uri: string;
  pending: boolean;
};

type Props = {
  items: StripItem[];
  canAdd: boolean;
  disabled?: boolean;
  onAdd: () => void;
  onRemove: (item: StripItem) => void;
  onOpen: (index: number) => void;
};

const TILE = 84;

export function PhotoStrip({ items, canAdd, disabled = false, onAdd, onRemove, onOpen }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      {items.map((item, index) => (
        <View key={item.key} style={styles.tileWrap}>
          <Pressable
            onPress={() => onOpen(index)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Photo ${index + 1}`}
          >
            <Image source={{ uri: item.uri }} style={styles.image} />
            {item.pending ? (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingText}>Nouveau</Text>
              </View>
            ) : null}
          </Pressable>
          {disabled ? null : (
            <Pressable
              onPress={() => onRemove(item)}
              hitSlop={8}
              style={styles.remove}
              accessibilityRole="button"
              accessibilityLabel={`Retirer la photo ${index + 1}`}
            >
              <Ionicons name="close" size={14} color={colors.surface} />
            </Pressable>
          )}
        </View>
      ))}
      {canAdd && !disabled ? (
        <Pressable
          onPress={onAdd}
          style={({ pressed }) => [styles.tile, styles.addTile, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Ajouter des photos"
        >
          <Ionicons name="camera-outline" size={24} color={colors.cobalt} />
          <Text style={styles.addText}>Ajouter</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    marginHorizontal: -spacing.lg,
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    gap: spacing.md,
  },
  tileWrap: {
    width: TILE,
    height: TILE,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.7,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  pendingBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.lemon,
    borderTopWidth: stroke,
    borderTopColor: colors.ink,
    paddingVertical: 1,
    alignItems: 'center',
  },
  pendingText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    color: colors.ink,
  },
  remove: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ink,
    borderWidth: stroke,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: {
    borderStyle: 'dashed',
    borderColor: colors.cobalt,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  addText: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.cobalt,
  },
});
