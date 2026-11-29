import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { useCities } from '@/features/cities/CitiesProvider';
import { useIntro } from '@/features/intro/IntroProvider';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

type RowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

function SettingsRow({ icon, label, onPress, destructive = false }: RowProps) {
  const tint = destructive ? colors.danger : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, destructive && styles.rowDestructive, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={tint} />
      <Text style={[styles.rowLabel, { color: tint }]} numberOfLines={1}>
        {label}
      </Text>
      {destructive ? null : <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { usersById } = useUsers();
  const { activeCity } = useCities();
  const { replay } = useIntro();

  const displayName = (user && usersById[user.uid]?.displayName) ?? user?.email ?? '…';

  function confirmSignOut() {
    Alert.alert('Déconnexion', 'Tu veux te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <View style={styles.identity}>
        <Text style={styles.identityHint}>Connecté·e en tant que</Text>
        <Text style={styles.identityName} numberOfLines={1}>
          {displayName}
        </Text>
      </View>
      <SettingsRow
        icon="location-outline"
        label={`Ville active : ${activeCity.name}`}
        onPress={() => router.push('/city/select')}
      />
      <SettingsRow icon="play-circle-outline" label="Revoir l’intro" onPress={replay} />
      <View style={styles.spacer} />
      <SettingsRow icon="log-out-outline" label="Se déconnecter" onPress={confirmSignOut} destructive />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  identity: {
    alignSelf: 'flex-start',
    gap: 2,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.lemon,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
    transform: [{ rotate: '-2deg' }],
  },
  identityHint: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.inkMuted,
  },
  identityName: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.ink,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  rowDestructive: {
    borderColor: colors.danger,
  },
  pressed: {
    opacity: 0.85,
  },
  rowLabel: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 17,
  },
  spacer: {
    height: spacing.lg,
  },
});
