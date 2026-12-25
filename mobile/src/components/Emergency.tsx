import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/theme';

import { Card, Icon, Txt } from './ui';

const services = [
  { number: '190', label: 'Polícia' },
  { number: '192', label: 'SAMU' },
  { number: '193', label: 'Bombeiros' },
  { number: '199', label: 'Defesa Civil' },
];

export function Emergency() {
  const theme = useTheme();
  const { fg, bg } = theme.status.verifying;

  return (
    <Card style={{ borderColor: fg, backgroundColor: bg }}>
      <View style={styles.row}>
        <Icon name="warning-outline" color={fg} />
        <Txt size={13} style={styles.flex}>
          Há risco para alguém? Ligue primeiro. O URBIX não avisa os serviços de emergência.
        </Txt>
      </View>
      <View style={styles.row}>
        {services.map(({ number, label }) => (
          <Pressable
            key={number}
            accessibilityRole="button"
            accessibilityLabel={`Ligar ${number}, ${label}`}
            style={[styles.call, { borderColor: theme.border, backgroundColor: theme.surface }]}
            onPress={() => Linking.openURL(`tel:${number}`).catch(() => {})}>
            <Txt weight="bold" size={15}>{number}</Txt>
            <Txt muted size={10}>{label}</Txt>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  call: { flex: 1, height: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
