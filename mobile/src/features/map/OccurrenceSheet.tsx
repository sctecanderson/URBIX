import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import { categories } from '@/components/categories';
import { Card, Icon, type IconName, Txt } from '@/components/ui';
import { ThreadModal, type ThreadTab } from '@/features/community/ThreadModal';
import { type Counts, Verdicts } from '@/features/community/Verdicts';
import { VideoPlayer } from '@/features/feed/VideoPlayer';
import { formatDistance, statusLabels } from '@/features/occurrences';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';

import type { MapItem } from './types';

export function OccurrenceSheet({ item: initial }: { item: MapItem }) {
  const theme = useTheme();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [thread, setThread] = useState<ThreadTab | null>(null);
  const item = { ...initial, ...counts };
  const [url, setUrl] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState('');
  const category = categories.find((entry) => entry.id === item.category_id);
  const { fg, bg } = theme.status[item.status];

  async function watch() {
    if (!item.media_path) return;
    setOpening(true);
    setProblem('');
    const { data } = await supabase.storage.from('occurrence-media').createSignedUrl(item.media_path, 3600);
    setOpening(false);
    if (data) setUrl(data.signedUrl);
    else setProblem('Não consegui abrir a mídia.');
  }

  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: theme.surface2 }]}>
          <MaterialCommunityIcons name={category?.icon ?? 'alert-outline'} size={26} color={theme.accentText} />
        </View>
        <View style={styles.flex}>
          <Txt weight="bold" size={16}>{category?.label ?? 'Ocorrência'}</Txt>
          <Txt muted size={12}>{item.address_label ?? `A ${formatDistance(item.distance_m)} de você`}</Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${statusLabels[item.status]}. Ver histórico`}
          hitSlop={8}
          onPress={() => setThread('history')}
          style={[styles.status, { borderColor: fg, backgroundColor: bg }]}>
          <Txt weight="semibold" size={12} color={fg}>{statusLabels[item.status]}</Txt>
        </Pressable>
      </View>

      {item.description ? <Txt size={13}>{item.description}</Txt> : null}
      {problem ? <Txt muted size={12}>{problem}</Txt> : null}

      <Verdicts item={item} onChange={setCounts} />

      <View style={styles.row}>
        <Action
          icon="navigate-outline"
          label="Traçar rota"
          onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}`).catch(() => setProblem('Não consegui abrir o mapa de rotas.'))}
        />
        <Action icon="chatbubble-outline" label="Comentar" onPress={() => setThread('comments')} />
        {item.media_path ? (
          <Action icon="play-outline" label={item.media_type === 'photo' ? 'Ver foto' : 'Assistir'} onPress={watch} busy={opening} />
        ) : null}
      </View>

      {thread ? <ThreadModal id={item.id} initial={thread} onClose={() => setThread(null)} onCommented={() => {}} /> : null}

      {url ? (
        <Modal visible animationType="fade" onRequestClose={() => setUrl(null)}>
          <View style={styles.viewer}>
            {item.media_type === 'photo' ? (
              <Image source={{ uri: url }} style={styles.media} resizeMode="contain" />
            ) : (
              <View style={styles.media}>
                <VideoPlayer url={url} active />
              </View>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" style={styles.close} onPress={() => setUrl(null)}>
              <Icon name="close" size={26} color="#fff" />
            </Pressable>
          </View>
        </Modal>
      ) : null}
    </Card>
  );
}

function Action({ icon, label, onPress, busy }: { icon: IconName; label: string; onPress: () => void; busy?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" style={[styles.action, { borderColor: theme.border }]} disabled={busy} onPress={onPress}>
      {busy ? <ActivityIndicator color={theme.accent} /> : <Icon name={icon} size={20} />}
      <Txt size={12} weight="medium">{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  status: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1 },
  action: { flex: 1, height: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  viewer: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  media: { width: '100%', height: '100%' },
  close: { position: 'absolute', top: 48, left: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
