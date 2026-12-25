import * as ImagePicker from 'expo-image-picker';

import { pickPhoto, readBytes } from '@/features/publish/media';
import { supabase } from '@/lib/supabase';

export function avatarUrl(path: string | null | undefined) {
  return path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : null;
}

/** Apaga todos os arquivos da pasta do usuário, menos o indicado. */
export async function removeAvatars(userId: string, keep?: string) {
  const bucket = supabase.storage.from('avatars');
  const { data, error } = await bucket.list(userId);
  if (error) throw error;
  const old = data.map((file) => `${userId}/${file.name}`).filter((path) => path !== keep);
  if (old.length) {
    const removed = await bucket.remove(old);
    if (removed.error) throw removed.error;
  }
}

/** Escolhe uma foto da galeria e grava como avatar. Devolve null se o usuário desistir. */
export async function changeAvatar(userId: string) {
  await ImagePicker.requestMediaLibraryPermissionsAsync();
  const photo = await pickPhoto('library');
  if (!photo) return null;
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const uploaded = await supabase.storage
    .from('avatars')
    .upload(path, await readBytes(photo.uri), { contentType: 'image/jpeg' });
  if (uploaded.error) throw uploaded.error;
  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId);
  if (error) throw error;
  await removeAvatars(userId, path).catch(() => {});
  return path;
}
