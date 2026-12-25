import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Avatar, Card, Icon, type IconName, Txt } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { avatarUrl, changeAvatar } from '@/features/profile/avatar';
import { Achievements, DeleteAccount, EditProfile, Help, MyPosts, Privacy } from '@/features/profile/ProfileSheets';
import { supabase } from '@/lib/supabase';
import { type ThemePreference, useThemeControls } from '@/theme/theme';
import type { Database } from '@/types/database';

type Profile = Database['public']['Functions']['get_my_profile']['Returns'][number];

const appearances: { id: ThemePreference; label: string }[] = [
  { id: 'dark', label: 'Escuro' },
  { id: 'light', label: 'Claro' },
  { id: 'auto', label: 'Auto' },
];

type SheetId = 'edit' | 'posts' | 'achievements' | 'privacy' | 'help' | 'delete';

const menu: { id?: SheetId; icon: IconName; title: string; hint: string }[] = [
  { id: 'edit', icon: 'person-outline', title: 'Editar perfil', hint: 'Seu nome' },
  { id: 'posts', icon: 'document-text-outline', title: 'Minhas publicações', hint: 'Ver e excluir o que você registrou' },
  { icon: 'time-outline', title: 'Ocorrências em análise', hint: 'Em breve' },
  { id: 'achievements', icon: 'trophy-outline', title: 'Conquistas', hint: 'Seus níveis no URBIX' },
  { icon: 'notifications-outline', title: 'Preferências de notificação', hint: 'Em breve' },
  { id: 'privacy', icon: 'shield-checkmark-outline', title: 'Localização e privacidade', hint: 'O que fica visível e o que é apagado' },
  { id: 'help', icon: 'help-circle-outline', title: 'Ajuda', hint: 'Emergência e como usar' },
];

export default function ProfileScreen() {
  const { session } = useAuth();
  const { theme, preference, setPreference } = useThemeControls();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoProblem, setPhotoProblem] = useState('');
  const userId = session?.user.id ?? '';
  const close = () => setSheet(null);
  const reload = () => setAttempt((value) => value + 1);

  async function photo() {
    setPhotoBusy(true);
    setPhotoProblem('');
    try {
      if (await changeAvatar(userId)) reload();
    } catch {
      setPhotoProblem('Não foi possível trocar a foto.');
    } finally {
      setPhotoBusy(false);
    }
  }

  // XP e nível mudam em outras abas
  useFocusEffect(useCallback(reload, []));

  useEffect(() => {
    let active = true;
    setFailed(false);
    supabase.rpc('get_my_profile').then(({ data, error }) => {
      if (!active) return;
      if (error || !data?.[0]) setFailed(true);
      else setProfile(data[0]);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  const progress = profile?.next_level_xp ? Math.min(profile.xp / profile.next_level_xp, 1) : 1;

  return (
    <Screen>
      <Card>
        <View style={styles.row}>
          <Pressable accessibilityRole="button" accessibilityLabel="Trocar foto" disabled={photoBusy} onPress={photo}>
            <Avatar size={76} uri={avatarUrl(profile?.avatar_path)} />
            <View style={[styles.camera, { backgroundColor: theme.accent }]}>
              <Icon name={photoBusy ? 'hourglass-outline' : 'camera'} size={14} color={theme.onAccent} />
            </View>
          </Pressable>
          <View style={styles.flex}>
            <View style={styles.inline}>
              <Txt weight="bold" size={18}>{profile?.display_name ?? profile?.username ?? 'Seu perfil'}</Txt>
            </View>
            <View style={styles.inline}>
              <Icon name="location-outline" size={14} color={theme.textMuted} />
              <Txt muted size={13}>Brusque - SC</Txt>
            </View>
            <Txt muted size={12}>{session?.user.email}</Txt>
          </View>
        </View>

        <View style={styles.levelRow}>
          <Txt weight="bold" color={theme.accentText}>{profile?.level_name ?? 'Nível'}</Txt>
          {profile ? (
            <Txt muted size={12}>
              {profile.xp} XP{profile.next_level_xp ? ` / ${profile.next_level_xp} XP` : ''}
            </Txt>
          ) : null}
        </View>
        <View style={[styles.bar, { backgroundColor: theme.surface2 }]}>
          <View style={[styles.barFill, { width: `${profile ? progress * 100 : 0}%`, backgroundColor: theme.accent }]} />
        </View>
        {failed ? (
          <Pressable accessibilityRole="button" onPress={() => setAttempt(attempt + 1)}>
            <Txt muted size={12}>Não foi possível carregar o perfil. Toque para tentar de novo.</Txt>
          </Pressable>
        ) : null}

        {photoProblem ? <Txt muted size={12}>{photoProblem}</Txt> : null}
      </Card>

      <Card style={styles.menu}>
        {menu.map(({ id, icon, title, hint }, index) => (
          <Pressable
            key={title}
            accessibilityRole="button"
            accessibilityState={{ disabled: !id }}
            disabled={!id}
            onPress={() => id && setSheet(id)}
            style={[styles.item, index > 0 && { borderTopWidth: 1, borderColor: theme.border }, !id && styles.soon]}>
            <Icon name={icon} size={24} />
            <View style={styles.flex}>
              <Txt weight="medium" size={15}>{title}</Txt>
              <Txt muted size={12}>{hint}</Txt>
            </View>
            {id ? <Icon name="chevron-forward" size={18} color={theme.textMuted} /> : null}
          </Pressable>
        ))}
      </Card>

      <Card>
        <Txt weight="medium" size={15}>Aparência</Txt>
        <View style={[styles.segments, { backgroundColor: theme.surface2 }]}>
          {appearances.map(({ id, label }) => {
            const on = id === preference;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setPreference(id)}
                style={[styles.segment, on && { backgroundColor: theme.accent }]}>
                <Txt weight="semibold" size={13} color={on ? theme.onAccent : theme.textMuted}>{label}</Txt>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        style={[styles.signOut, { borderColor: theme.border, backgroundColor: theme.surface }]}
        onPress={() => supabase.auth.signOut({ scope: 'local' })}>
        <Txt weight="semibold">Sair</Txt>
      </Pressable>

      <Pressable accessibilityRole="button" style={styles.danger} onPress={() => setSheet('delete')}>
        <Txt size={13} color={theme.status.active.fg}>Excluir conta</Txt>
      </Pressable>

      {sheet === 'edit' ? (
        <EditProfile userId={userId} name={profile?.display_name ?? ''} onClose={close} onSaved={reload} />
      ) : null}
      {sheet === 'posts' ? <MyPosts onClose={() => { close(); reload(); }} /> : null}
      {sheet === 'achievements' ? <Achievements xp={profile?.xp ?? 0} onClose={close} /> : null}
      {sheet === 'privacy' ? <Privacy onClose={close} /> : null}
      {sheet === 'help' ? <Help onClose={close} /> : null}
      {sheet === 'delete' ? <DeleteAccount userId={userId} onClose={close} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  camera: { position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1 },
  menu: { paddingVertical: 0, gap: 0 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14 },
  segment: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  soon: { opacity: 0.5 },
  danger: { height: 44, alignItems: 'center', justifyContent: 'center' },
  signOut: { height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1 },
});
