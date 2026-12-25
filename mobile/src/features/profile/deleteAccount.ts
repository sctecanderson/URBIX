import { supabase } from '@/lib/supabase';

import { removeAvatars } from './avatar';

/** Apaga os arquivos e depois a conta. Não tem volta. */
export async function deleteAccount(userId: string) {
  const media = await supabase.rpc('my_media');
  if (media.error) throw media.error;
  if (media.data.length) {
    const removed = await supabase.storage.from('occurrence-media').remove(media.data);
    if (removed.error) throw removed.error;
  }
  await removeAvatars(userId);
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut({ scope: 'local' });
}
