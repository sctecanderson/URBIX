export const statusLabels = {
  active: 'Ativa',
  verifying: 'Em verificação',
  resolved: 'Resolvida',
  stale: 'Sem atualização',
};

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}
