import type { CategoryId } from '@/components/categories';
import { supabase } from '@/lib/supabase';

import { type Media, readBytes } from './media';

const BUCKET = 'occurrence-media';

export type Draft = {
  category: CategoryId;
  media: Media | null; // null = só texto
  description: string;
  anonymous: boolean;
  lat: number;
  lng: number;
  address?: string;
};

const messages: Record<string, string> = {
  rate_limited: 'Você atingiu o limite de 10 publicações por hora.',
  invalid_location: 'Localização inválida. Atualize o local e tente de novo.',
  description_required: 'Escreva uma descrição para publicar só com texto.',
};

function friendly(message: string) {
  return messages[message] ?? 'Não foi possível publicar. Verifique a conexão e tente de novo.';
}

function filePath(id: string, media: Media) {
  if (media.kind === 'photo') return { path: `${id}/photo.jpg`, contentType: 'image/jpeg' };
  return /\.mov$/i.test(media.uri)
    ? { path: `${id}/video.mov`, contentType: 'video/quicktime' }
    : { path: `${id}/video.mp4`, contentType: 'video/mp4' };
}

/** Cria o rascunho, envia o arquivo e publica. Desfaz o rascunho se algo falhar antes disso. */
export async function publish(draft: Draft) {
  const { media } = draft;
  const created = await supabase.rpc('create_occurrence', {
    p_category: draft.category,
    p_lat: draft.lat,
    p_lng: draft.lng,
    p_media_type: media?.kind ?? 'text',
    p_description: draft.description.trim() || undefined,
    p_anonymous: draft.anonymous,
    p_happened_at: media?.capturedAt?.toISOString(),
    p_address: draft.address?.slice(0, 160),
  });
  if (created.error) throw new Error(friendly(created.error.message));

  const id = created.data;
  const file = media ? filePath(id, media) : null;

  async function discard() {
    if (file) await supabase.storage.from(BUCKET).remove([file.path]);
    await supabase.rpc('delete_occurrence', { p_id: id });
  }

  if (media && file) {
    try {
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(file.path, await readBytes(media.uri), { contentType: file.contentType });
      if (error) throw error;
    } catch {
      await discard();
      throw new Error('O envio do arquivo falhou. Verifique a conexão e tente de novo.');
    }
  }

  const { error } = await supabase.rpc('publish_occurrence', { p_id: id });
  if (error) {
    // sem código do banco = falha de rede: pode ter publicado, então não apaga nada
    if (!error.code) {
      throw new Error('Não consegui confirmar a publicação. Espere um pouco antes de enviar de novo.');
    }
    await discard();
    throw new Error(friendly(error.message));
  }
}
