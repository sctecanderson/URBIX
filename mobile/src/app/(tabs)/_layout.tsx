import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName, Txt } from '@/components/ui';
import { useTheme } from '@/theme/theme';

const tabs: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', title: 'Feed', icon: 'home-outline', activeIcon: 'home' },
  { name: 'map', title: 'Mapa', icon: 'map-outline', activeIcon: 'map' },
  { name: 'publish', title: 'Registrar', icon: 'camera', activeIcon: 'camera' },
  { name: 'activity', title: 'Atividades', icon: 'clipboard-outline', activeIcon: 'clipboard' },
  { name: 'profile', title: 'Perfil', icon: 'person-outline', activeIcon: 'person' },
];

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: {
          height: 80 + insets.bottom,
          paddingTop: 8,
          backgroundColor: theme.background,
          borderTopColor: theme.border,
        },
      }}>
      {tabs.map(({ name, title, icon, activeIcon }) => {
        const record = name === 'publish';
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: ({ focused }) =>
                record ? (
                  <View style={[styles.glow, { borderColor: theme.accent, backgroundColor: theme.background }]}>
                    <View style={[styles.record, { backgroundColor: theme.accent }]}>
                      <Icon name={icon} size={26} color={theme.onAccent} />
                    </View>
                  </View>
                ) : (
                  <Icon name={focused ? activeIcon : icon} size={24} color={focused ? theme.accentText : theme.text} />
                ),
              tabBarLabel: ({ focused }) => (
                <View style={styles.label}>
                  <Txt size={11} weight="medium" color={focused ? theme.accentText : theme.text}>{title}</Txt>
                  <View style={[styles.underline, focused && !record && { backgroundColor: theme.accent }]} />
                </View>
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute', top: -34, width: 66, height: 66, borderRadius: 33, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 18px rgba(255, 208, 10, 0.45)',
  },
  record: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  label: { alignItems: 'center', gap: 4 },
  underline: { width: 32, height: 3, borderRadius: 2 },
});
