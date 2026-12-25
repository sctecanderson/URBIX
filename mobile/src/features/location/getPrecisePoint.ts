import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { testPlace } from './testPlace';

/** Posição de agora, com a precisão que o banco exige para confirmar presença. */
export async function getPrecisePoint() {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (granted) {
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      return { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy ?? 999 };
    }
  } catch {
    // cai no retorno abaixo
  }
  if (testPlace && Platform.OS === 'web') return { lat: testPlace.lat, lng: testPlace.lng, accuracy: 10 };
  return null;
}
