import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { CategoryId } from '@/components/categories';
import { CategoryChips } from '@/components/CategoryChips';
import { Screen } from '@/components/Screen';
import { Icon, Txt } from '@/components/ui';
import { RADIUS_M } from '@/features/feed/useFeed';
import { useCurrentPlace } from '@/features/location/useCurrentPlace';
import { OccurrenceMap } from '@/features/map/OccurrenceMap';
import { OccurrenceSheet } from '@/features/map/OccurrenceSheet';
import type { MapHandle, MapItem } from '@/features/map/types';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/theme';

export default function MapScreen() {
  const theme = useTheme();
  const { place, problem, locate } = useCurrentPlace();
  const [items, setItems] = useState<MapItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const map = useRef<MapHandle>(null);
  const box = { backgroundColor: theme.surface, borderColor: theme.border };

  useFocusEffect(
    useCallback(() => {
      locate();
    }, [locate]),
  );

  useEffect(() => {
    if (!place) return;
    let active = true;
    setFailed(false);
    supabase.rpc('map_nearby', { p_lat: place.lat, p_lng: place.lng, p_radius_m: RADIUS_M }).then(({ data, error }) => {
      if (!active) return;
      if (error) setFailed(true);
      else setItems(data);
    });
    return () => {
      active = false;
    };
  }, [place]);

  const shown = (items ?? []).filter((item) => !category || item.category_id === category);
  const selected = shown.find((item) => item.id === selectedId);
  const status = failed
    ? 'Não foi possível carregar as ocorrências.'
    : items && !shown.length
      ? category
        ? 'Nada nessa categoria por aqui.'
        : `Nenhuma ocorrência ativa num raio de ${RADIUS_M / 1000} km.`
      : '';

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <View style={styles.heading}>
          <Txt weight="bold" size={22}>Mapa de ocorrências</Txt>
          <Txt muted>Acompanhe os incidentes em tempo real.</Txt>
        </View>
        <CategoryChips value={category} onChange={(id) => setCategory(id === category ? null : id)} />
      </View>

      <View style={[styles.map, { borderColor: theme.border }]}>
        {place ? (
          <OccurrenceMap ref={map} center={place} items={shown} selectedId={selectedId} onSelect={setSelectedId} />
        ) : (
          <View style={styles.waiting}>
            {problem ? (
              <Pressable accessibilityRole="button" style={styles.retry} onPress={locate}>
                <Txt style={styles.center}>{problem}</Txt>
                <Txt weight="bold" color={theme.accentText}>Tentar de novo</Txt>
              </Pressable>
            ) : (
              <ActivityIndicator color={theme.accent} />
            )}
          </View>
        )}

        {place ? (
          <View style={styles.overlay} pointerEvents="box-none">
            {status ? (
              <View style={[styles.notice, box]}>
                <Txt size={13} style={styles.center}>{status}</Txt>
              </View>
            ) : null}
            <View style={styles.controls} pointerEvents="box-none">
              <Pressable accessibilityRole="button" accessibilityLabel="Minha localização" style={[styles.control, box]} onPress={() => map.current?.recenter()}>
                <MaterialCommunityIcons name="crosshairs-gps" size={22} color={theme.text} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Aproximar" style={[styles.control, box]} onPress={() => map.current?.zoom(1)}>
                <Icon name="add" />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Afastar" style={[styles.control, box]} onPress={() => map.current?.zoom(-1)}>
                <Icon name="remove" />
              </Pressable>
            </View>
            {selected ? <OccurrenceSheet key={selected.id} item={selected} /> : null}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 12, gap: 12, paddingBottom: 12 },
  heading: { paddingHorizontal: 4 },
  map: { flex: 1, marginHorizontal: 12, marginBottom: 40, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  retry: { alignItems: 'center', gap: 8 },
  center: { textAlign: 'center' },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', padding: 10, gap: 10, zIndex: 1 },
  notice: { position: 'absolute', top: 10, left: 10, right: 10, padding: 10, borderRadius: 12, borderWidth: 1 },
  controls: { alignSelf: 'flex-end', gap: 8 },
  control: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
