import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { categories } from '@/components/categories';
import { Screen } from '@/components/Screen';
import { Card, Icon, type IconName, Txt } from '@/components/ui';
import { ThreadModal, type ThreadTab } from '@/features/community/ThreadModal';
import { statusLabels } from '@/features/occurrences';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';
import type { Database } from '@/types/database';

type Activity = Database['public']['Functions']['my_activity']['Returns'][number];
type Saved = Database['public']['Functions']['saved_list']['Returns'][number];
type TabId = 'replies' | 'saved' | 'updates';

const tabs: { id: TabId; label: string; icon: IconName; empty: string }[] = [
  { id: 'replies', label: 'Respostas', icon: 'notifications-outline', empty: 'Quando alguém comentar numa publicação sua, aparece aqui.' },
  { id: 'saved', label: 'Salvos', icon: 'bookmark-outline', empty: 'Toque em Salvar numa publicação do Feed para acompanhar.' },
  { id: 'updates', label: 'Atualizações', icon: 'megaphone-outline', empty: 'Mudanças de status nas suas publicações e nas salvas aparecem aqui.' },
];

const category = (id: string) => categories.find((item) => item.id === id);

const when = (date: string) =>
  new Date(date).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ActivityScreen() {
  const theme = useTheme();
  const [tab, setTab] = useState<TabId>('replies');
  const [activity, setActivity] = useState<Activity[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [thread, setThread] = useState<{ id: string; tab: ThreadTab } | null>(null);

  const load = useCallback(async () => {
    const [a, s] = await Promise.all([supabase.rpc('my_activity'), supabase.rpc('saved_list')]);
    setFailed(!!(a.error || s.error));
    if (a.data) setActivity(a.data);
    if (s.data) setSaved(s.data);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function unsave(id: string) {
    const { error } = await supabase.from('saved_occurrences').delete().eq('occurrence_id', id);
    if (!error) setSaved((current) => current.filter((item) => item.id !== id));
  }

  const replies = activity.filter((item) => item.kind === 'reply');
  const updates = activity.filter((item) => item.kind !== 'reply');
  const counts = { replies: replies.length, saved: saved.length, updates: updates.length };

  const rows =
    tab === 'saved'
      ? saved.map((item) => ({
          key: item.id,
          id: item.id,
          categoryId: item.category_id,
          title: category(item.category_id)?.label ?? 'Ocorrência',
          body: item.description ?? statusLabels[item.status],
          place: item.address_label,
          date: item.published_at,
          open: 'history' as ThreadTab,
        }))
      : (tab === 'replies' ? replies : updates).map((item) => ({
          key: `${item.kind}-${item.occurrence_id}-${item.created_at}`,
          id: item.occurrence_id,
          categoryId: item.category_id,
          title:
            item.kind === 'reply'
              ? `${item.actor ?? 'Alguém'} comentou`
              : item.kind === 'corroborated'
                ? 'Confirmada pela comunidade'
                : 'Status atualizado',
          body: item.kind === 'reply' ? item.body : item.status ? `Agora está: ${statusLabels[item.status]}` : null,
          place: item.address_label,
          date: item.created_at,
          open: (item.kind === 'reply' ? 'comments' : 'history') as ThreadTab,
        }));

  return (
    <Screen>
      <View style={styles.heading}>
        <Txt weight="bold" size={28}>Atividades</Txt>
        <Txt muted>Acompanhe as novidades das ocorrências que você acompanha.</Txt>
      </View>

      <View style={styles.tabs}>
        {tabs.map(({ id, label, icon }) => {
          const on = id === tab;
          const color = on ? theme.accentText : theme.text;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(id)}
              style={[styles.tab, { borderColor: on ? theme.accent : theme.border, backgroundColor: theme.surface }]}>
              <Icon name={icon} size={16} color={color} />
              <Txt size={11} weight="medium" color={color}>{label}</Txt>
              {counts[id] ? (
                <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                  <Txt size={11} weight="bold" color={theme.onAccent}>{counts[id]}</Txt>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {loading ? <ActivityIndicator color={theme.accent} /> : null}
      {failed ? (
        <Pressable accessibilityRole="button" onPress={load}>
          <Txt muted style={styles.center}>Não foi possível carregar. Toque para tentar de novo.</Txt>
        </Pressable>
      ) : null}
      {!loading && !failed && !rows.length ? (
        <Card>
          <Txt muted style={styles.center}>{tabs.find((item) => item.id === tab)?.empty}</Txt>
        </Card>
      ) : null}

      {rows.map((row) => (
        <Pressable key={row.key} accessibilityRole="button" onPress={() => setThread({ id: row.id, tab: row.open })}>
          <Card style={styles.card}>
            <View style={[styles.round, { backgroundColor: theme.surface2 }]}>
              <MaterialCommunityIcons name={category(row.categoryId)?.icon ?? 'alert-outline'} size={22} color={theme.accentText} />
            </View>
            <View style={styles.flex}>
              <Txt weight="semibold" size={15}>{row.title}</Txt>
              {row.body ? <Txt size={13}>{row.body}</Txt> : null}
              <Txt muted size={12}>{[row.place, row.date ? when(row.date) : null].filter(Boolean).join(' · ')}</Txt>
            </View>
            {tab === 'saved' ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Remover dos salvos" style={styles.unsave} onPress={() => unsave(row.id)}>
                <Icon name="bookmark" color={theme.accentText} />
              </Pressable>
            ) : (
              <Icon name="chevron-forward" size={18} color={theme.textMuted} />
            )}
          </Card>
        </Pressable>
      ))}

      {thread ? <ThreadModal id={thread.id} initial={thread.tab} onClose={() => setThread(null)} onCommented={() => {}} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  center: { textAlign: 'center' },
  heading: { paddingHorizontal: 4 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 44, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1 },
  badge: { minWidth: 18, height: 18, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center' },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  unsave: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
