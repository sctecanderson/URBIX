import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { getPrecisePoint } from '@/features/location/getPrecisePoint';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';
import type { Database } from '@/types/database';

type Occurrence = Database['public']['Functions']['feed_nearby']['Returns'][number];
type Verdict = Database['public']['Functions']['validate_occurrence']['Args']['p_verdict'];
export type Counts = Pick<Occurrence, 'status' | 'still_there_count' | 'resolved_count' | 'corroborated'>;

const messages: Record<string, string> = {
  too_far: 'Você precisa estar a até 100 m do local para confirmar.',
  imprecise_location: 'O GPS está impreciso. Vá para um lugar aberto e tente de novo.',
  own_occurrence: 'Você não pode confirmar a própria publicação.',
  not_found: 'Essa publicação não está mais disponível.',
};

export function Verdicts({ item, onChange }: { item: Occurrence; onChange: (counts: Counts) => void }) {
  const theme = useTheme();
  const [sending, setSending] = useState<Verdict | null>(null);
  const [voted, setVoted] = useState<Verdict | null>(null);
  const [notice, setNotice] = useState('');

  if (item.is_mine) {
    return (
      <Txt muted size={12}>
        Ainda está lá: {item.still_there_count} · Já foi resolvido: {item.resolved_count}
      </Txt>
    );
  }

  async function vote(verdict: Verdict) {
    setSending(verdict);
    setNotice('');
    try {
      const point = await getPrecisePoint();
      if (!point) {
        setNotice('Permita o acesso à localização para confirmar.');
        return;
      }
      const { error } = await supabase.rpc('validate_occurrence', {
        p_id: item.id,
        p_verdict: verdict,
        p_lat: point.lat,
        p_lng: point.lng,
        p_accuracy_m: point.accuracy,
      });
      if (error) {
        setNotice(messages[error.message] ?? 'Não foi possível confirmar. Tente de novo.');
        return;
      }
      setVoted(verdict);
      setNotice('Resposta registrada. Obrigado por ajudar.');
      const { data } = await supabase.rpc('get_occurrence', { p_id: item.id });
      const fresh = data?.[0];
      if (fresh) {
        const { status, still_there_count, resolved_count, corroborated } = fresh;
        onChange({ status, still_there_count, resolved_count, corroborated });
      }
    } finally {
      setSending(null);
    }
  }

  const options: { id: Verdict; label: string; count: number }[] = [
    { id: 'still_there', label: 'Ainda está lá', count: item.still_there_count },
    { id: 'resolved', label: 'Já foi resolvido', count: item.resolved_count },
  ];

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        {options.map(({ id, label, count }) => {
          const on = voted === id;
          const color = on ? theme.onAccent : theme.text;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, busy: sending === id }}
              disabled={!!sending}
              onPress={() => vote(id)}
              style={[styles.button, { borderColor: on ? theme.accent : theme.border, backgroundColor: on ? theme.accent : theme.surface2 }]}>
              {sending === id ? (
                <ActivityIndicator color={theme.accent} />
              ) : (
                <Txt weight="semibold" size={13} color={color}>
                  {label}{count ? ` (${count})` : ''}
                </Txt>
              )}
            </Pressable>
          );
        })}
      </View>
      {notice ? <Txt muted size={12}>{notice}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
