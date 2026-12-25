import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { categories } from '@/components/categories';
import { Emergency } from '@/components/Emergency';
import { Sheet } from '@/components/Sheet';
import { Card, Icon, Txt } from '@/components/ui';
import { statusLabels } from '@/features/occurrences';
import { supabase } from '@/lib/supabase';
import { fonts, useTheme } from '@/theme/theme';
import type { Database } from '@/types/database';

import { deleteAccount } from './deleteAccount';

type Occurrence = Database['public']['Functions']['my_occurrences']['Returns'][number];
type Close = { onClose: () => void };

export function EditProfile({ userId, name, onClose, onSaved }: Close & { userId: string; name: string; onSaved: () => void }) {
  const theme = useTheme();
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    setBusy(true);
    setFailed(false);
    const { error } = await supabase.from('profiles').update({ display_name: value.trim() || null }).eq('id', userId);
    setBusy(false);
    if (error) return setFailed(true);
    onSaved();
    onClose();
  }

  return (
    <Sheet title="Editar perfil" onClose={onClose}>
      <Txt muted>Nome que aparece no seu perfil.</Txt>
      <TextInput
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
        accessibilityLabel="Nome"
        maxLength={60}
        value={value}
        onChangeText={setValue}
      />
      {failed ? <Txt muted>Não foi possível salvar. Tente de novo.</Txt> : null}
      <Pressable accessibilityRole="button" disabled={busy} style={[styles.button, { backgroundColor: theme.accent }]} onPress={save}>
        {busy ? <ActivityIndicator color={theme.onAccent} /> : <Txt weight="bold" color={theme.onAccent}>Salvar</Txt>}
      </Pressable>
    </Sheet>
  );
}

export function MyPosts({ onClose }: Close) {
  const theme = useTheme();
  const [items, setItems] = useState<Occurrence[] | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    supabase.rpc('my_occurrences').then(({ data, error }) => {
      if (error) setProblem('Não foi possível carregar.');
      setItems(data ?? []);
    });
  }, []);

  async function remove(item: Occurrence) {
    setProblem('');
    const file = item.media_path ? await supabase.storage.from('occurrence-media').remove([item.media_path]) : null;
    const { error } = file?.error ? file : await supabase.rpc('delete_occurrence', { p_id: item.id });
    if (error) return setProblem('Não consegui excluir. Tente de novo.');
    setItems((current) => current?.filter((other) => other.id !== item.id) ?? null);
  }

  return (
    <Sheet title="Minhas publicações" onClose={onClose}>
      {!items ? <ActivityIndicator color={theme.accent} /> : null}
      {problem ? <Txt muted>{problem}</Txt> : null}
      {items?.length === 0 ? <Txt muted>Você ainda não publicou nada.</Txt> : null}
      {items?.map((item) => {
        const category = categories.find((entry) => entry.id === item.category_id);
        const confirming = asking === item.id;
        return (
          <Card key={item.id}>
            <View style={styles.row}>
              <MaterialCommunityIcons name={category?.icon ?? 'alert-outline'} size={24} color={theme.accentText} />
              <View style={styles.flex}>
                <Txt weight="semibold">{category?.label}</Txt>
                <Txt muted size={12}>{item.description ?? item.address_label}</Txt>
                <Txt muted size={12}>
                  {statusLabels[item.status]} · {item.comment_count} {item.comment_count === 1 ? 'comentário' : 'comentários'}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Excluir publicação"
                style={styles.icon}
                onPress={() => setAsking(confirming ? null : item.id)}>
                <Icon name={confirming ? 'close' : 'trash-outline'} />
              </Pressable>
            </View>
            {confirming ? (
              <Pressable accessibilityRole="button" style={[styles.button, { borderWidth: 1, borderColor: theme.status.active.fg }]} onPress={() => remove(item)}>
                <Txt weight="semibold">Excluir de vez</Txt>
              </Pressable>
            ) : null}
          </Card>
        );
      })}
    </Sheet>
  );
}

export function Achievements({ xp, onClose }: Close & { xp: number }) {
  const theme = useTheme();
  const [levels, setLevels] = useState<Database['public']['Tables']['levels']['Row'][]>([]);

  useEffect(() => {
    supabase.from('levels').select('*').order('min_xp').then(({ data }) => setLevels(data ?? []));
  }, []);

  return (
    <Sheet title="Conquistas" onClose={onClose}>
      {levels.map((level) => {
        const reached = xp >= level.min_xp;
        return (
          <Card key={level.level} style={[styles.row, reached && { borderColor: theme.accent }]}>
            <Icon name={reached ? 'trophy' : 'lock-closed-outline'} color={reached ? theme.accentText : theme.textMuted} />
            <View style={styles.flex}>
              <Txt weight="semibold">{level.name}</Txt>
              <Txt muted size={12}>A partir de {level.min_xp} XP</Txt>
            </View>
          </Card>
        );
      })}
      <Txt muted size={13}>
        Você ganha 5 XP ao publicar, 15 quando a sua publicação é confirmada pela comunidade e 3 ao confirmar a de outra pessoa.
      </Txt>
    </Sheet>
  );
}

export function Privacy({ onClose }: Close) {
  return (
    <Sheet title="Localização e privacidade" onClose={onClose}>
      <Txt>Sua localização é lida enquanto você usa o app, para mostrar o que está perto, publicar e confirmar ocorrências.</Txt>
      <Txt>O local, o texto e a mídia de uma publicação ficam visíveis para quem tem conta no URBIX.</Txt>
      <Txt>Publicar como anônimo esconde o seu nome. O vídeo e a foto continuam mostrando o que foi gravado.</Txt>
      <Txt>Ao excluir uma publicação, o arquivo é apagado; o registro do texto e do local permanece no banco.</Txt>
      <Txt>Ao excluir a conta, o perfil, as publicações, os comentários e os arquivos são apagados.</Txt>
    </Sheet>
  );
}

export function Help({ onClose }: Close) {
  return (
    <Sheet title="Ajuda" onClose={onClose}>
      <Emergency />
      <Txt weight="semibold">Como publicar</Txt>
      <Txt muted>Toque em Registrar, grave ou escolha a mídia, marque a categoria e publique.</Txt>
      <Txt weight="semibold">Como confirmar</Txt>
      <Txt muted>A até 100 m do local, toque em "Ainda está lá" ou "Já foi resolvido".</Txt>
    </Sheet>
  );
}

export function DeleteAccount({ userId, onClose }: Close & { userId: string }) {
  const theme = useTheme();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = word.trim().toUpperCase() === 'EXCLUIR';
  const danger = theme.status.active.fg;

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await deleteAccount(userId);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Sheet title="Excluir conta" onClose={busy ? () => {} : onClose}>
      <Txt>Isso apaga para sempre o seu perfil, publicações, vídeos, fotos, comentários e XP. Não dá para desfazer.</Txt>
      <Txt muted>Para confirmar, escreva EXCLUIR.</Txt>
      <TextInput
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
        accessibilityLabel="Confirmação"
        autoCapitalize="characters"
        autoCorrect={false}
        value={word}
        onChangeText={setWord}
      />
      {failed ? <Txt muted>Não consegui concluir. Verifique a conexão e tente de novo.</Txt> : null}
      <Pressable
        accessibilityRole="button"
        disabled={!ready || busy}
        style={[styles.button, { borderWidth: 1, borderColor: danger }, !ready && styles.dim]}
        onPress={confirm}>
        {busy ? <ActivityIndicator color={danger} /> : <Txt weight="bold" color={danger}>Excluir minha conta</Txt>}
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { height: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15 },
  button: { height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.45 },
});
