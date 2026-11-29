import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { StampTabBar } from '@/components/StampTabBar';
import { CitySwitcher } from '@/features/cities/CitySwitcher';
import { colors, fonts, spacing, stroke } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <StampTabBar {...props} />}
      screenOptions={{
        sceneStyle: { backgroundColor: colors.paper },
        headerStyle: { backgroundColor: colors.paper },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
        headerLeft: () => (
          <Pressable
            onPress={() => router.push('/place/random')}
            hitSlop={8}
            style={styles.dice}
            accessibilityRole="button"
            accessibilityLabel="On fait quoi ce soir ?"
          >
            <Ionicons name="dice-outline" size={20} color={colors.ink} />
          </Pressable>
        ),
        headerRight: () => (
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={8}
            style={styles.settings}
            accessibilityRole="button"
            accessibilityLabel="Réglages"
          >
            <Ionicons name="settings-outline" size={22} color={colors.ink} />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Lieux',
          headerTitle: () => <CitySwitcher />,
          tabBarIcon: ({ color, size }) => <Ionicons name="location-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="balcon"
        options={{
          title: 'Balcon',
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="videos"
        options={{
          title: 'Vidéos',
          tabBarIcon: ({ color, size }) => <Ionicons name="logo-youtube" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="cave"
        options={{
          title: 'Cave',
          headerTitle: 'Dans ma cave il y a…',
          tabBarIcon: ({ color, size }) => <Ionicons name="wine-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dice: {
    marginLeft: spacing.lg,
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lemon,
    borderWidth: stroke,
    borderColor: colors.ink,
    transform: [{ rotate: '6deg' }],
  },
  settings: {
    marginRight: spacing.lg,
  },
});
