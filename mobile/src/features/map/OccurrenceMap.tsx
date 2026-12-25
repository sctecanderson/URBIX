import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { categories } from '@/components/categories';
import { useTheme } from '@/theme/theme';

import type { MapItem, MapProps } from './types';

// estilo escuro do Google Maps (Android); o iOS usa userInterfaceStyle
const darkStyle = [
  { elementType: 'geometry', stylers: [{ color: '#141d29' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8c98a8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b121b' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#263242' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f2238' }] },
];

const DELTA = 0.03;

/** Mapa do celular. A versão web está em OccurrenceMap.web.tsx. */
export function OccurrenceMap({ ref, center, items, selectedId, onSelect }: MapProps) {
  const theme = useTheme();
  const map = useRef<MapView>(null);
  const region = { latitude: center.lat, longitude: center.lng, latitudeDelta: DELTA, longitudeDelta: DELTA };

  useImperativeHandle(ref, () => ({
    recenter: () => map.current?.animateToRegion(region),
    zoom: async (delta) => {
      const camera = await map.current?.getCamera();
      if (!camera) return;
      // Google usa zoom; Apple usa altitude
      map.current?.animateCamera(
        camera.zoom !== undefined && camera.zoom !== null
          ? { zoom: camera.zoom + delta }
          : { altitude: (camera.altitude ?? 2000) * (delta > 0 ? 0.5 : 2) },
      );
    },
  }));

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={region}
      showsUserLocation
      showsMyLocationButton={false}
      toolbarEnabled={false}
      userInterfaceStyle={theme.isDark ? 'dark' : 'light'}
      customMapStyle={theme.isDark ? darkStyle : []}
      onPress={(event) => {
        if (event.nativeEvent.action !== 'marker-press') onSelect(null);
      }}>
      {items.map((item) => (
        <Pin key={`${item.id}-${item.id === selectedId}`} item={item} selected={item.id === selectedId} onPress={() => onSelect(item.id)} />
      ))}
    </MapView>
  );
}

function Pin({ item, selected, onPress }: { item: MapItem; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const [tracking, setTracking] = useState(true);
  const icon = categories.find((category) => category.id === item.category_id)?.icon ?? 'alert-outline';
  const color = selected ? theme.accent : theme.textMuted;

  // no Android o marcador é uma foto da view: espera o ícone desenhar e congela
  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Marker coordinate={{ latitude: item.lat, longitude: item.lng }} onPress={onPress} tracksViewChanges={tracking}>
      <View style={styles.pin}>
        <View style={[styles.head, { backgroundColor: theme.surface, borderColor: color }]}>
          <MaterialCommunityIcons name={icon} size={20} color={color} />
        </View>
        <View style={[styles.tip, { borderTopColor: color }]} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  pin: { alignItems: 'center' },
  head: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  tip: { width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -2 },
});
