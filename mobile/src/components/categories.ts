// ids e ordem iguais aos da tabela `categories`
export const categories = [
  { id: 'traffic_accident', label: 'Acidente', icon: 'car-emergency' },
  { id: 'pothole', label: 'Buraco', icon: 'traffic-cone' },
  { id: 'broken_signal', label: 'Semáforo', icon: 'traffic-light' },
  { id: 'flood', label: 'Alagamento', icon: 'waves' },
  { id: 'risk_area', label: 'Risco', icon: 'alert-outline' },
  { id: 'weather', label: 'Clima', icon: 'weather-lightning-rainy' },
  { id: 'public_safety', label: 'Segurança', icon: 'shield-alert-outline' },
  { id: 'road_blocked', label: 'Via bloqueada', icon: 'minus-circle-outline' },
  { id: 'road_object', label: 'Objeto na via', icon: 'package-variant' },
  { id: 'urban_works', label: 'Manutenção', icon: 'hammer-wrench' },
] as const;

export type CategoryId = (typeof categories)[number]['id'];
