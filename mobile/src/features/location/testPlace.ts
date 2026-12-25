import { Platform } from 'react-native';

// só no desenvolvimento pela web, onde o navegador pode negar o GPS
export const testPlace =
  __DEV__ && Platform.OS === 'web'
    ? { lat: -27.0979, lng: -48.9175, title: 'Brusque (local de teste)', address: 'Local de teste, Brusque - SC' }
    : null;
