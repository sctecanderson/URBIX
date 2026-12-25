import type { Ref } from 'react';

import type { Database } from '@/types/database';

export type MapItem = Database['public']['Functions']['map_nearby']['Returns'][number];

export type MapHandle = { recenter: () => void; zoom: (delta: 1 | -1) => void };

export type MapProps = {
  ref?: Ref<MapHandle>;
  center: { lat: number; lng: number };
  items: MapItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};
