import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export const MAX_SECONDS = 30;
export const MAX_BYTES = 50 * 1024 * 1024; // limite do bucket occurrence-media

export type Media = { kind: 'video' | 'photo'; uri: string; capturedAt?: Date; seconds?: number };

/** Erro com mensagem pronta para mostrar na tela. */
export class MediaError extends Error {}

export function assertSize(uri: string) {
  if (Platform.OS !== 'web' && new File(uri).size > MAX_BYTES) {
    throw new MediaError('O arquivo passou de 50 MB. Grave um vídeo mais curto.');
  }
}

export async function readBytes(uri: string) {
  return Platform.OS === 'web' ? (await fetch(uri)).arrayBuffer() : new File(uri).arrayBuffer();
}

export async function pickVideo(): Promise<Media | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720, // só iOS
  });
  const asset = result.assets?.[0];
  if (!asset) return null;
  const seconds = asset.duration ? Math.round(asset.duration / 1000) : undefined;
  if (seconds && seconds > MAX_SECONDS) {
    throw new MediaError(`Esse vídeo tem ${seconds} s. O limite é ${MAX_SECONDS} s.`);
  }
  assertSize(asset.uri);
  return { kind: 'video', uri: asset.uri, seconds };
}

export async function pickPhoto(source: 'camera' | 'library'): Promise<Media | null> {
  if (source === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new MediaError('Libere o acesso à câmera nos ajustes do celular.');
  }
  const open = source === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await open({ mediaTypes: ['images'] });
  const asset = result.assets?.[0];
  if (!asset) return null;

  // regrava como JPEG menor, o que também descarta os metadados (EXIF) da foto original
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > 1600) context.resize({ width: 1600 });
  const image = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  assertSize(image.uri);
  return { kind: 'photo', uri: image.uri, capturedAt: source === 'camera' ? new Date() : undefined };
}
