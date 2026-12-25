import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Icon, Txt } from '@/components/ui';
import { statusLabels } from '@/features/occurrences';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme/theme';
import type { Database } from '@/types/database';

type Comment = Database['public']['Functions']['list_comments']['Returns'][number];
type Event = Database['public']['Functions']['list_events']['Returns'][number];
export type ThreadTab = 'comments' | 'history';

const MAX = 280; // mesmo limite da tabela

const when = (date: string) =>
  new Date(date).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function eventLabel({ kind, status }: Event) {
  if (kind === 'published') return 'Publicada';
  if (kind === 'corroborated') return 'Confirmada pela comunidade';
  return status ? `Status mudou para ${statusLabels[status]}` : 'Status atualizado';
}

type Props = { id: string; initial: ThreadTab; onClose: () => void; onCommented: () => void };

export function ThreadModal({ id, initial, onClose, onCommented }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState(initial);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [events, setEvents] = useState<Event[] | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    const [c, e] = await Promise.all([
      supabase.rpc('list_comments', { p_occurrence: id }),
      supabase.rpc('list_events', { p_id: id }),
    ]);
    if (c.error || e.error) setProblem('Não foi possível carregar. Feche e tente de novo.');
    setComments(c.data ?? []);
    setEvents(e.data ?? []);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function send() {
    if (!body.trim() || sending) return;
    setSending(true);
    setProblem('');
    const { error } = await supabase.rpc('add_comment', { p_occurrence: id, p_body: body });
    setSending(false);
    if (error) {
      setProblem(error.message === 'rate_limited' ? 'Muitos comentários seguidos. Espere um minuto.' : 'Não foi possível enviar.');
      return;
    }
    setBody('');
    onCommented();
    load();
  }

  const loading = tab === 'comments' ? !comments : !events;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, { backgroundColor: theme.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          {(['comments', 'history'] as const).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === key }}
              onPress={() => setTab(key)}
              style={[styles.tab, { borderColor: tab === key ? theme.accent : theme.border }]}>
              <Txt weight="semibold" size={13} color={tab === key ? theme.accentText : theme.textMuted}>
                {key === 'comments' ? 'Comentários' : 'Histórico'}
              </Txt>
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar" style={styles.close} onPress={onClose}>
            <Icon name="close" size={26} />
          </Pressable>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {loading ? <ActivityIndicator color={theme.accent} /> : null}
          {tab === 'comments' && comments?.length === 0 ? <Txt muted style={styles.center}>Ninguém comentou ainda.</Txt> : null}
          {tab === 'comments'
            ? comments?.map((comment) => (
                <View key={comment.id} style={styles.row}>
                  <Avatar size={36} />
                  <View style={styles.flex}>
                    <Txt weight="semibold" size={13}>
                      {comment.author_username ?? 'Anônimo'}
                      {comment.is_mine ? ' (você)' : ''}
                    </Txt>
                    <Txt>{comment.body}</Txt>
                    <Txt muted size={11}>{when(comment.created_at)}</Txt>
                  </View>
                </View>
              ))
            : events?.map((event) => (
                <View key={`${event.kind}-${event.created_at}`} style={styles.row}>
                  <View style={[styles.dot, { backgroundColor: theme.accent }]} />
                  <View style={styles.flex}>
                    <Txt weight="medium">{eventLabel(event)}</Txt>
                    <Txt muted size={12}>{when(event.created_at)}</Txt>
                  </View>
                </View>
              ))}
        </ScrollView>

        {problem ? <Txt muted size={12} style={styles.center}>{problem}</Txt> : null}
        {tab === 'comments' ? (
          <View style={styles.composer}>
            <TextInput
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
              accessibilityLabel="Escrever comentário"
              placeholder="Escreva um comentário..."
              placeholderTextColor={theme.textMuted}
              maxLength={MAX}
              value={body}
              onChangeText={setBody}
              onSubmitEditing={send}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enviar"
              disabled={sending || !body.trim()}
              style={[styles.send, { backgroundColor: theme.accent }, !body.trim() && styles.dim]}
              onPress={send}>
              {sending ? <ActivityIndicator color={theme.onAccent} /> : <Icon name="send" size={20} color={theme.onAccent} />}
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  tab: { height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, justifyContent: 'center' },
  close: { marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, gap: 16 },
  row: { flexDirection: 'row', gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  composer: { flexDirection: 'row', gap: 8, padding: 12 },
  input: { flex: 1, minWidth: 0, height: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 14 },
  send: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
});
