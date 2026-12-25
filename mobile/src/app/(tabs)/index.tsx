import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View, type FlatListProps } from 'react-native';

import type { CategoryId } from '@/components/categories';
import { CategoryChips } from '@/components/CategoryChips';
import { Screen } from '@/components/Screen';
import { Card, Icon, Txt } from '@/components/ui';
import { PostCard } from '@/features/feed/PostCard';
import { type FeedItem, RADIUS_M, useFeed } from '@/features/feed/useFeed';
import { useCurrentPlace } from '@/features/location/useCurrentPlace';
import { fonts, useTheme } from '@/theme/theme';

const viewability = { itemVisiblePercentThreshold: 60 };

export default function FeedScreen() {
  const theme = useTheme();
  const { place, problem, locate } = useCurrentPlace();
  const { items, loading, failed, loaded, reload, loadMore, remove, patch } = useFeed();
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const [visibleId, setVisibleId] = useState<string | null>(null);
  const box = { backgroundColor: theme.surface2, borderColor: theme.border };

  // ao voltar para a aba: localiza de novo, o que também recarrega a lista e renova os links
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      locate();
      return () => setFocused(false);
    }, [locate]),
  );

  useEffect(() => {
    if (place) reload(place.lat, place.lng);
  }, [place, reload]);

  const onViewable = useRef<NonNullable<FlatListProps<FeedItem>['onViewableItemsChanged']>>(({ viewableItems }) => {
    setVisibleId(viewableItems[0]?.item.id ?? null);
  }).current;

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const shown = items.filter(
    (item) =>
      (!category || item.category_id === category) &&
      (!term || `${item.description ?? ''} ${item.address_label ?? ''}`.toLocaleLowerCase('pt-BR').includes(term)),
  );
  const playingId = shown.some((item) => item.id === visibleId) ? visibleId : shown[0]?.id;
  const busy = !problem && !failed && (loading || !loaded);

  return (
    <Screen scroll={false}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <PostCard post={item} active={focused && item.id === playingId} onDelete={() => remove(item)}
            onChange={(changes) => patch(item.id, changes)}
          />
        )}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onViewableItemsChanged={onViewable}
        viewabilityConfig={viewability}
        onEndReached={() => place && loadMore(place.lat, place.lng)}
        refreshing={false}
        onRefresh={locate}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={[styles.field, box]}>
              <Icon name="search" color={theme.textMuted} />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                accessibilityLabel="Buscar ocorrências"
                placeholder="Buscar ocorrências, bairros ou ruas..."
                placeholderTextColor={theme.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <CategoryChips value={category} onChange={(id) => setCategory(id === category ? null : id)} />
          </View>
        }
        ListEmptyComponent={
          busy ? (
            <ActivityIndicator color={theme.accent} style={styles.spinner} />
          ) : problem || failed ? (
            <Empty
              title={problem ? 'Onde você está?' : 'Não foi possível carregar'}
              message={problem || 'Verifique a conexão.'}
              action="Tentar de novo"
              onPress={locate}
            />
          ) : (
            <Empty
              title="Nada por aqui ainda"
              message={
                category || term
                  ? 'Nenhuma ocorrência combina com o filtro.'
                  : `Nenhuma ocorrência num raio de ${RADIUS_M / 1000} km.`
              }
              action="Registrar ocorrência"
              onPress={() => router.navigate('/publish')}
            />
          )
        }
      />
    </Screen>
  );
}

function Empty({ title, message, action, onPress }: { title: string; message: string; action: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Card style={styles.empty}>
      <Txt weight="bold" size={18} style={styles.center}>{title}</Txt>
      <Txt muted style={styles.center}>{message}</Txt>
      <Pressable accessibilityRole="button" style={[styles.button, { backgroundColor: theme.accent }]} onPress={onPress}>
        <Txt weight="bold" color={theme.onAccent}>{action}</Txt>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 12, paddingBottom: 40, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: { gap: 12 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 13 },
  spinner: { paddingVertical: 48 },
  empty: { alignItems: 'center', paddingVertical: 32 },
  center: { textAlign: 'center' },
  button: { height: 48, paddingHorizontal: 24, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
