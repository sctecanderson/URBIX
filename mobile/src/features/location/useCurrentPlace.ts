import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

import { testPlace } from './testPlace';

export type Place = { lat: number; lng: number; title: string; address?: string };

export function useCurrentPlace() {
  const [place, setPlace] = useState<Place | null>(null);
  const [problem, setProblem] = useState('');
  const [locating, setLocating] = useState(false);

  const locate = useCallback(async () => {
    setLocating(true);
    setProblem('');
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setPlace(testPlace && { ...testPlace });
        setProblem(testPlace ? '' : 'Permita o acesso à sua localização.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const point = { lat: coords.latitude, lng: coords.longitude };
      let title = 'Local atual';
      let address: string | undefined;
      try {
        const [found] = await Location.reverseGeocodeAsync(coords);
        if (found) {
          const city = found.city ?? found.subregion;
          title = [found.district ?? found.street, city].filter(Boolean).join(' • ') || title;
          address = [found.street, found.district, city].filter(Boolean).join(', ') || undefined;
        }
      } catch {
        // sem endereço (web, sem rede): as coordenadas bastam
      }
      setPlace({ ...point, title, address });
    } catch {
      setPlace(testPlace && { ...testPlace });
      setProblem(testPlace ? '' : 'Não consegui obter sua localização. Ligue o GPS e toque no alvo.');
    } finally {
      setLocating(false);
    }
  }, []);

  return { place, problem, locating, locate };
}
