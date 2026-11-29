import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

type Props = {
  title: string;
  count: number;
  expanded: boolean;
  onPress: () => void;
};

export function CollapsibleHeader({ title, count, expanded, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={`${title} (${count})`}
    >
      <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.inkMuted} />
      <Text style={styles.title}>
        {title} ({count})
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 16,
    color: colors.inkMuted,
  },
});
