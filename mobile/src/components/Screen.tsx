import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';

import { Icon, Txt } from './ui';

/** Tela de aba: cabeçalho URBIX com a cidade e conteúdo rolável. */
/** `scroll={false}` entrega a área abaixo do cabeçalho para uma lista própria. */
export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View accessible accessibilityLabel="URBIX, sua cidade em tempo real">
          <Txt weight="extrabold" size={32} style={styles.wordmark}>
            URBI<Txt weight="extrabold" size={32} color={theme.accentText}>X</Txt>
          </Txt>
          <Txt muted size={13} weight="medium">sua cidade em tempo real.</Txt>
        </View>
        <View style={styles.city}>
          <Icon name="location-outline" />
          <View>
            <Txt weight="semibold" size={15}>Brusque - SC</Txt>
            <Txt muted size={11}>Trocar cidade</Txt>
          </View>
          <Icon name="chevron-down" size={18} color={theme.textMuted} />
        </View>
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14 },
  wordmark: { letterSpacing: -0.5, lineHeight: 36 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  content: { paddingHorizontal: 12, paddingBottom: 40, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
});
