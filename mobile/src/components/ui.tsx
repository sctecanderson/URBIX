import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, PropsWithChildren } from 'react';
import { Image, type StyleProp, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';

import { fonts, useTheme } from '@/theme/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
type Weight = keyof typeof fonts;

export function Txt({
  children, size = 14, weight = 'regular', muted, color, style,
}: PropsWithChildren<{ size?: number; weight?: Weight; muted?: boolean; color?: string; style?: StyleProp<TextStyle> }>) {
  const theme = useTheme();
  return (
    <Text style={[{ fontFamily: fonts[weight], fontSize: size, color: color ?? (muted ? theme.textMuted : theme.text) }, style]}>
      {children}
    </Text>
  );
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme();
  return <Ionicons name={name} size={size} color={color ?? theme.text} />;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>
      {children}
    </View>
  );
}

export function Avatar({ size = 52, uri }: { size?: number; uri?: string | null }) {
  const theme = useTheme();
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: theme.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="person" size={size * 0.55} color={theme.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 12 },
});
