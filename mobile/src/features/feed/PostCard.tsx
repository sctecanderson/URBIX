import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, Share, StyleSheet, View } from 'react-native';

import { categories } from '@/components/categories';
import { Avatar, Card, Icon, Txt } from '@/components/ui';
import { ThreadModal, type ThreadTab } from '@/features/community/ThreadModal';
import { Verdicts } from '@/features/community/Verdicts';
import { formatDistance, statusLabels } from '@/features/occurrences';
import { avatarUrl } from '@/features/profile/avatar';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';

import type { FeedItem } from './useFeed';
import { VideoPlayer } from './VideoPlayer';

type Props = {
  post: FeedItem;
  active: boolean;
  onDelete: () => Promise<void>;
  onChange: (changes: Partial<FeedItem>) => void;
};

export function PostCard({ post, active, onDelete, onChange }: Props) {
  const theme = useTheme();
  const [thread, setThread] = useState<ThreadTab | null>(null);
  const { fg, bg } = theme.status[post.status];
  const category = categories.find((item) => item.id === post.category_id)?.label ?? 'Ocorrência';
  const when = new Date(post.happened_at ?? post.published_at ?? Date.now());
  const place = post.address_label ?? category;

  async function toggleSaved() {
    const saved = !post.saved;
    onChange({ saved });
    const table = supabase.from('saved_occurrences');
    const { error } = saved
      ? await table.insert({ occurrence_id: post.id })
      : await table.delete().eq('occurrence_id', post.id);
    if (error) onChange({ saved: !saved });
  }

  return (
    <Card>
      <View style={styles.row}>
        <Avatar uri={avatarUrl(post.author_avatar_path)} />
        <View style={styles.flex}>
          <Txt weight="semibold" size={16}>{post.author_username ?? 'Anônimo'}</Txt>
          <Txt muted size={13}>{post.is_mine ? 'Sua publicação' : 'Morador colaborador'}</Txt>
        </View>
        <View style={styles.right}>
          <Txt muted size={12}>{when.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}</Txt>
          <Txt muted size={12}>{when.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</Txt>
        </View>
      </View>

      {post.is_mine ? <DeleteOwn onDelete={onDelete} /> : null}

      <View style={styles.row}>
        <Icon name="location-outline" />
        <View style={styles.flex}>
          <Txt weight="semibold" size={15}>{place}</Txt>
          <Txt muted size={13}>A {formatDistance(post.distance_m)} de você</Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${statusLabels[post.status]}. Ver histórico`}
          hitSlop={8}
          onPress={() => setThread('history')}
          style={[styles.status, { borderColor: fg, backgroundColor: bg }]}>
          <View style={[styles.dot, { backgroundColor: fg }]} />
          <Txt weight="semibold" size={13} color={fg}>{statusLabels[post.status]}</Txt>
          <Icon name="chevron-forward" size={14} color={fg} />
        </Pressable>
      </View>

      {post.media_type !== 'text' ? (
        <View style={styles.media}>
          {!post.mediaUrl ? (
            <Txt muted>Mídia indisponível</Txt>
          ) : post.media_type === 'video' ? (
            <VideoPlayer url={post.mediaUrl} active={active} />
          ) : (
            <Image source={{ uri: post.mediaUrl }} style={styles.fill} resizeMode="cover" accessibilityLabel={`Foto: ${category}`} />
          )}
        </View>
      ) : null}

      {post.description ? <Txt size={15} style={styles.text}>{post.description}</Txt> : null}

      <Verdicts item={post} onChange={onChange} />

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Comentários" style={styles.action} onPress={() => setThread('comments')}>
          <Icon name="chatbubble-outline" size={22} />
          <Txt size={13}>{post.comment_count} Comentar</Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.action}
          onPress={() => Share.share({ message: `URBIX: ${category}${post.address_label ? ` em ${post.address_label}` : ''}` }).catch(() => {})}>
          <Icon name="share-social-outline" size={22} />
          <Txt size={13}>Compartilhar</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: post.saved }} style={styles.action} onPress={toggleSaved}>
          <Icon name={post.saved ? 'bookmark' : 'bookmark-outline'} size={22} color={post.saved ? theme.accentText : theme.text} />
          <Txt size={13}>{post.saved ? 'Salvo' : 'Salvar'}</Txt>
        </Pressable>
      </View>
      <View style={[styles.tag, { borderColor: theme.border, backgroundColor: theme.surface2 }]}>
        <Txt size={12}>{category}</Txt>
      </View>

      {thread ? (
        <ThreadModal
          id={post.id}
          initial={thread}
          onClose={() => setThread(null)}
          onCommented={() => onChange({ comment_count: post.comment_count + 1 })}
        />
      ) : null}
    </Card>
  );
}

// confirmação dentro do próprio card: o Alert do React Native não aparece na web
function DeleteOwn({ onDelete }: { onDelete: () => Promise<void> }) {
  const theme = useTheme();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const danger = theme.isDark ? '#FF8173' : '#B82A18';

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await onDelete();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <Pressable accessibilityRole="button" style={[styles.action, styles.end]} onPress={() => setAsking(true)}>
        <Icon name="trash-outline" size={18} color={danger} />
        <Txt size={13} color={danger}>Excluir</Txt>
      </Pressable>
    );
  }

  return (
    <View style={[styles.confirm, { borderColor: danger }]}>
      <Txt size={13}>
        {failed ? 'Não consegui excluir. Tente de novo.' : 'Excluir esta publicação? Não dá para desfazer.'}
      </Txt>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.choice, { borderColor: theme.border }]}
          onPress={() => setAsking(false)}>
          <Txt weight="semibold" size={13}>Cancelar</Txt>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} style={[styles.choice, { borderColor: danger }]} onPress={confirm}>
          {busy ? <ActivityIndicator color={danger} /> : <Txt weight="semibold" size={13} color={danger}>Excluir</Txt>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  end: { alignSelf: 'flex-end' },
  confirm: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  choice: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  right: { alignItems: 'flex-end', gap: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 34, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  media: { width: '100%', aspectRatio: 4 / 5, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  text: { lineHeight: 22 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
});
