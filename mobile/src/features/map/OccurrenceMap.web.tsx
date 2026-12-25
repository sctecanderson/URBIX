import 'leaflet/dist/leaflet.css';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import L from 'leaflet';
import { type ComponentRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { categories } from '@/components/categories';
import { useTheme } from '@/theme/theme';

import type { MapProps } from './types';

/** Mapa da versão web (OpenStreetMap), usado para testar no computador. */
export function OccurrenceMap({ ref, center, items, selectedId, onSelect }: MapProps) {
  const theme = useTheme();
  const holder = useRef<ComponentRef<typeof View>>(null);
  const map = useRef<L.Map | null>(null);
  const pins = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  useImperativeHandle(ref, () => ({
    recenter: () => map.current?.setView([center.lat, center.lng], 14),
    zoom: (delta) => map.current?.setZoom(map.current.getZoom() + delta),
  }));

  useEffect(() => {
    const instance = L.map(holder.current as unknown as HTMLElement, { zoomControl: false }).setView([center.lat, center.lng], 14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(instance);
    instance.on('click', () => select.current(null));
    pins.current = L.layerGroup().addTo(instance);
    map.current = instance;
    return () => {
      instance.remove();
      map.current = null;
    };
  }, [center.lat, center.lng]);

  useEffect(() => {
    const tiles = map.current?.getPane('tilePane');
    if (tiles) tiles.style.filter = theme.isDark ? 'invert(1) hue-rotate(180deg) brightness(0.85) saturate(0.45)' : '';
  }, [theme.isDark, center.lat, center.lng]);

  useEffect(() => {
    const layer = pins.current;
    if (!layer) return;
    layer.clearLayers();
    for (const item of items) {
      const icon = categories.find((category) => category.id === item.category_id)?.icon ?? 'alert-outline';
      const color = item.id === selectedId ? theme.accent : theme.textMuted;
      // o conteúdo do pino vem só de constantes do app, nunca de texto do usuário
      const html = `<div style="width:40px;height:40px;box-sizing:border-box;border-radius:20px;border:3px solid ${color};background:${theme.surface};color:${color};display:flex;align-items:center;justify-content:center;font-family:material-community;font-size:20px">${String.fromCodePoint(Number(MaterialCommunityIcons.glyphMap[icon]))}</div><div style="width:0;height:0;margin:-2px auto 0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid ${color}"></div>`;
      L.marker([item.lat, item.lng], {
        icon: L.divIcon({ html, className: '', iconSize: [40, 47], iconAnchor: [20, 47] }),
      })
        .on('click', () => select.current(item.id))
        .addTo(layer);
    }
  }, [items, selectedId, theme, center.lat, center.lng]);

  // zIndex 0 prende as camadas do Leaflet abaixo dos botões e do cartão
  return <View ref={holder} style={[StyleSheet.absoluteFill, styles.map, { backgroundColor: theme.surface }]} />;
}

const styles = StyleSheet.create({
  map: { zIndex: 0 },
});
