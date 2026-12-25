import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { fonts, useTheme } from '@/theme/theme';

import { categories, type CategoryId } from './categories';

type Props = { value?: CategoryId | null; onChange?: (id: CategoryId) => void };

/** Sem `value`, guarda a própria seleção. */
export function CategoryChips({ value, onChange }: Props) {
  const theme = useTheme();
  const [own, setOwn] = useState<CategoryId>(categories[0].id);
  const selected = value === undefined ? own : value;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {categories.map(({ id, label, icon }) => {
        const on = id === selected;
        const color = on ? theme.accentText : theme.text;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              setOwn(id);
              onChange?.(id);
            }}
            style={[styles.chip, { borderColor: on ? theme.accent : theme.border, backgroundColor: theme.surface }]}>
            <MaterialCommunityIcons name={icon} size={18} color={color} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
});
