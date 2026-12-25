import { useCallback, useRef, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Occurrence = Database['public']['Functions']['feed_nearby']['Returns'][number];
export type FeedItem = Occurrence & { mediaUrl?: string; saved?: boolean };

export const RADIUS_M = 5000;
const PAGE = 10;

async function fetchPage(lat: number, lng: number, last?: Occurrence): Promise<FeedItem[]> {
  const { data, error } = await supabase.rpc('feed_nearby', {
    p_lat: lat,
    p_lng: lng,
    p_radius_m: RADIUS_M,
    p_before: last?.published_at ?? undefined,
    p_before_id: last?.id,
    p_limit: PAGE,
  });
  if (error) throw error;

  const marks = data.length
    ? await supabase.from('saved_occurrences').select('occurrence_id').in('occurrence_id', data.map((item) => item.id))
    : null;
  const saved = new Set(marks?.data?.map((row) => row.occurrence_id));
  const rows = data.map((item) => ({ ...item, saved: saved.has(item.id) }));

  const paths = data.flatMap((item) => (item.media_path ? [item.media_path] : []));
  if (!paths.length) return rows;
  // o bucket é privado: cada arquivo precisa de um link temporário
  const signed = await supabase.storage.from('occurrence-media').createSignedUrls(paths, 3600);
  if (signed.error) throw signed.error;
  const urls = new Map(signed.data.map((file) => [file.path, file.signedUrl]));
  return rows.map((item) => ({ ...item, mediaUrl: (item.media_path && urls.get(item.media_path)) || undefined }));
}

export function useFeed() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const request = useRef(0); // ignora respostas que chegam depois de um recarregamento
  const busy = useRef(false);
  const ended = useRef(false);

  const reload = useCallback(async (lat: number, lng: number) => {
    const id = ++request.current;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const page = await fetchPage(lat, lng);
      if (id !== request.current) return;
      ended.current = page.length < PAGE;
      setItems(page);
      setLoaded(true);
    } catch {
      if (id === request.current) setFailed(true);
    } finally {
      if (id === request.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, []);

  async function loadMore(lat: number, lng: number) {
    if (busy.current || ended.current || !items.length) return;
    busy.current = true;
    const id = request.current;
    try {
      const page = await fetchPage(lat, lng, items[items.length - 1]);
      if (id !== request.current) return;
      ended.current = page.length < PAGE;
      setItems((current) => [...current, ...page]);
    } catch {
      // a próxima rolagem tenta de novo
    } finally {
      if (id === request.current) busy.current = false;
    }
  }

  /** Apaga o arquivo e depois a publicação (só o autor consegue). */
  async function remove(item: FeedItem) {
    if (item.media_path) {
      const { error } = await supabase.storage.from('occurrence-media').remove([item.media_path]);
      if (error) throw error;
    }
    const { error } = await supabase.rpc('delete_occurrence', { p_id: item.id });
    if (error) throw error;
    setItems((current) => current.filter((other) => other.id !== item.id));
  }

  function patch(id: string, changes: Partial<FeedItem>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  return { items, loading, failed, loaded, reload, loadMore, remove, patch };
}
