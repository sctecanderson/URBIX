import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { type PropsWithChildren, useCallback, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { categories, type CategoryId } from '@/components/categories';
import { CategoryChips } from '@/components/CategoryChips';
import { Emergency } from '@/components/Emergency';
import { Screen } from '@/components/Screen';
import { Card, Icon, type IconName, Txt } from '@/components/ui';
import { type Media, MediaError, pickPhoto, pickVideo } from '@/features/publish/media';
import { publish } from '@/features/publish/publish';
import { RecordModal } from '@/features/publish/RecordModal';
import { useCurrentPlace } from '@/features/location/useCurrentPlace';
import { fonts, useTheme } from '@/theme/theme';

type Kind = 'video' | 'photo' | 'text';

const urgent: CategoryId[] = ['traffic_accident', 'public_safety', 'risk_area', 'weather'];

const kinds: { id: Kind; icon: IconName; label: string; hint: string }[] = [
  { id: 'video', icon: 'videocam-outline', label: 'Vídeo', hint: 'Gravar ou selecionar' },
  { id: 'photo', icon: 'camera-outline', label: 'Foto', hint: 'Tirar ou selecionar' },
  { id: 'text', icon: 'document-text-outline', label: 'Apenas texto', hint: 'Descrever ocorrência' },
];

function Step({ title, hint, children }: PropsWithChildren<{ title: string; hint?: string }>) {
  return (
    <Card>
      <View>
        <Txt weight="semibold" size={15}>{title}</Txt>
        {hint ? <Txt muted size={13}>{hint}</Txt> : null}
      </View>
      {children}
    </Card>
  );
}

export default function PublishScreen() {
  const theme = useTheme();
  const [kind, setKind] = useState<Kind>('video');
  const [media, setMedia] = useState<Media | null>(null);
  const [category, setCategory] = useState<CategoryId>(categories[0].id);
  const [description, setDescription] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const { place, problem, locating, locate } = useCurrentPlace();
  const line = { borderColor: theme.border };
  const when = (media?.capturedAt ?? new Date()).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  useFocusEffect(
    useCallback(() => {
      locate();
    }, [locate]),
  );

  const missing = !place
    ? 'Falta o local.'
    : kind !== 'text' && !media
      ? `Falta ${kind === 'video' ? 'o vídeo' : 'a foto'}.`
      : kind === 'text' && !description.trim()
        ? 'Falta a descrição.'
        : '';

  function choose(next: Kind) {
    setKind(next);
    setNotice('');
    if (media && media.kind !== next) setMedia(null);
  }

  async function attach(pick: () => Promise<Media | null>) {
    setNotice('');
    try {
      const picked = await pick();
      if (picked) setMedia(picked);
    } catch (error) {
      setNotice(error instanceof MediaError ? error.message : 'Não consegui abrir esse arquivo.');
    }
  }

  async function submit() {
    if (!place || missing) {
      setNotice(missing);
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      await publish({
        category, description, anonymous,
        media: kind === 'text' ? null : media,
        lat: place.lat, lng: place.lng, address: place.address,
      });
      setMedia(null);
      setDescription('');
      setNotice('Ocorrência publicada. Ela já aparece no Feed.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível publicar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.heading}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back} onPress={() => router.navigate('/')}>
          <Icon name="arrow-back" size={26} />
        </Pressable>
        <View style={styles.flex}>
          <Txt weight="bold" size={21}>Publicar ocorrência</Txt>
          <Txt muted size={13}>Registre e ajude a tornar a cidade mais segura.</Txt>
        </View>
      </View>

      <Step title="1. Mídia da ocorrência" hint="Adicione um vídeo, foto ou descreva em texto.">
        <View style={styles.row}>
          {kinds.map(({ id, icon, label, hint }) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: kind === id }}
              onPress={() => choose(id)}
              style={[styles.media, { borderColor: kind === id ? theme.accent : theme.border, backgroundColor: theme.surface2 }]}>
              <Icon name={icon} size={28} color={kind === id ? theme.accentText : theme.text} />
              <Txt weight="semibold" size={13}>{label}</Txt>
              <Txt muted size={11} style={styles.center}>{hint}</Txt>
            </Pressable>
          ))}
        </View>

        {kind !== 'text' ? (
          <View style={styles.row}>
            {kind === 'photo' || Platform.OS !== 'web' ? (
              <Source
                icon={kind === 'video' ? 'radio-button-on' : 'camera'}
                label={kind === 'video' ? 'Gravar agora' : 'Tirar agora'}
                onPress={() => (kind === 'video' ? setRecording(true) : attach(() => pickPhoto('camera')))}
              />
            ) : null}
            <Source
              icon="images-outline"
              label="Galeria"
              onPress={() => attach(kind === 'video' ? pickVideo : () => pickPhoto('library'))}
            />
          </View>
        ) : null}

        {media ? (
          <View style={[styles.box, { borderColor: theme.status.resolved.fg }]}>
            {media.kind === 'photo' ? (
              <Image source={{ uri: media.uri }} style={styles.thumb} />
            ) : (
              <Icon name="checkmark-circle" size={28} color={theme.status.resolved.fg} />
            )}
            <Txt weight="medium" style={styles.flex}>
              {media.kind === 'photo' ? 'Foto pronta' : `Vídeo pronto${media.seconds ? ` (${media.seconds} s)` : ''}`}
            </Txt>
            <Pressable accessibilityRole="button" accessibilityLabel="Remover" style={styles.back} onPress={() => setMedia(null)}>
              <Icon name="trash-outline" />
            </Pressable>
          </View>
        ) : null}
      </Step>

      <Step title="2. Categoria" hint={`Qual o tipo desta ocorrência? Deslize para ver as ${categories.length}.`}>
        <CategoryChips value={category} onChange={setCategory} />
      </Step>

      {urgent.includes(category) ? <Emergency /> : null}

      <Step title="3. Local da ocorrência">
        <View style={styles.row}>
          <View style={[styles.box, styles.flex, line]}>
            <Icon name="location-outline" />
            <View style={styles.flex}>
              <Txt weight="semibold">{place?.title ?? (locating ? 'Localizando…' : 'Sem localização')}</Txt>
              <Txt muted size={12}>{place ? (place.address ?? `${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`) : problem}</Txt>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Atualizar localização" style={[styles.locate, line]} onPress={locate}>
            {locating ? <ActivityIndicator color={theme.accent} /> : <MaterialCommunityIcons name="crosshairs-gps" size={24} color={theme.text} />}
          </Pressable>
        </View>
      </Step>

      <Step title="4. Data e hora">
        <View style={[styles.box, line]}>
          <Icon name="calendar-outline" />
          <View>
            <Txt weight="medium">{when}</Txt>
            <Txt muted size={12}>{media?.capturedAt ? 'Momento da captura' : 'Momento da publicação'}</Txt>
          </View>
        </View>
      </Step>

      <Step title="5. Descrição">
        <View style={[styles.description, line]}>
          <TextInput
            style={[styles.input, { color: theme.text }]}
            accessibilityLabel="Descrição"
            placeholder="Conte o que aconteceu..."
            placeholderTextColor={theme.textMuted}
            multiline
            maxLength={500}
            value={description}
            onChangeText={setDescription}
          />
          <Txt muted size={12} style={styles.counter}>{description.length}/500</Txt>
        </View>
      </Step>

      <Step title="6. Privacidade">
        <Toggle icon="incognito" label="Publicar como anônimo" hint="Seu nome não será exibido no feed público." value={anonymous} onChange={setAnonymous} />
      </Step>

      <Step title="7. Ferramentas de proteção">
        <Toggle icon="eye-off-outline" label="Desfocar rostos e placas" hint="Em breve." value={false} />
      </Step>

      <Card style={styles.info}>
        <Icon name="information-circle-outline" size={26} color={theme.textMuted} />
        <Txt muted size={13} style={styles.flex}>
          A publicação fica visível para outras pessoas na hora. Confira antes: evite mostrar rostos e placas.
        </Txt>
      </Card>

      {notice ? <Txt style={styles.center}>{notice}</Txt> : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        style={[styles.publish, { backgroundColor: theme.accent }, (busy || !!missing) && styles.dim]}
        onPress={submit}>
        {busy ? (
          <ActivityIndicator color={theme.onAccent} />
        ) : (
          <>
            <Icon name="paper-plane" size={20} color={theme.onAccent} />
            <Txt weight="bold" size={16} color={theme.onAccent}>Publicar ocorrência</Txt>
          </>
        )}
      </Pressable>

      {recording ? (
        <RecordModal
          onClose={() => setRecording(false)}
          onRecorded={(recorded) => {
            setMedia(recorded);
            setRecording(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

function Source({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" style={[styles.source, { borderColor: theme.border }]} onPress={onPress}>
      <Icon name={icon} size={20} color={theme.accentText} />
      <Txt weight="semibold" size={13}>{label}</Txt>
    </Pressable>
  );
}

function Toggle({ icon, label, hint, value, onChange }: {
  icon: 'incognito' | 'eye-off-outline'; label: string; hint: string; value: boolean; onChange?: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={26} color={theme.text} />
      <View style={styles.flex}>
        <Txt weight="medium">{label}</Txt>
        <Txt muted size={12}>{hint}</Txt>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={!onChange}
        onValueChange={onChange}
        trackColor={{ true: theme.accent, false: theme.border }}
        thumbColor="#FFFFFF"
        {...{ activeThumbColor: '#FFFFFF' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  media: { flex: 1, alignSelf: 'stretch', alignItems: 'center', gap: 4, paddingVertical: 14, paddingHorizontal: 4, borderRadius: 14, borderWidth: 1 },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1 },
  locate: { width: 52, alignSelf: 'stretch', borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  description: { borderRadius: 14, borderWidth: 1, padding: 12 },
  input: { height: 72, textAlignVertical: 'top', fontFamily: fonts.regular, fontSize: 14 },
  counter: { textAlign: 'right' },
  source: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 14, borderWidth: 1 },
  thumb: { width: 56, height: 44, borderRadius: 8 },
  dim: { opacity: 0.55 },
  info: { flexDirection: 'row', alignItems: 'center' },
  publish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 56, borderRadius: 14 },
});
