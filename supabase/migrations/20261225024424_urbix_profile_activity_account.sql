create function public.my_occurrences() returns setof public.occurrence_card
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select c.* from occurrences o, lateral to_card(o, o.location) c
   where o.author_id = auth.uid() and o.moderation = 'approved' and o.deleted_at is null
   order by o.published_at desc limit 100
$$;

create function public.saved_list() returns setof public.occurrence_card
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select c.* from saved_occurrences s
    join occurrences o on o.id = s.occurrence_id,
    lateral to_card(o, o.location) c
   where s.user_id = auth.uid() and o.moderation = 'approved' and o.deleted_at is null
   order by s.created_at desc limit 100
$$;

-- respostas: comentários de outros nas minhas publicações
-- atualizações: mudanças nas minhas publicações e nas salvas
create function public.my_activity()
returns table (kind text, occurrence_id uuid, category_id text, address_label text,
               body text, actor text, status public.occurrence_status, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from (
    select 'reply'::text, o.id, o.category_id, o.address_label, c.body, p.username,
           null::public.occurrence_status, c.created_at
      from comments c
      join occurrences o on o.id = c.occurrence_id
      join profiles p on p.id = c.author_id
     where o.author_id = auth.uid() and c.author_id <> auth.uid() and not c.hidden
       and o.moderation = 'approved' and o.deleted_at is null
    union all
    select e.kind, o.id, o.category_id, o.address_label, null::text, null::text, e.status, e.created_at
      from occurrence_events e
      join occurrences o on o.id = e.occurrence_id
     where e.kind <> 'published' and o.moderation = 'approved' and o.deleted_at is null
       and (o.author_id = auth.uid()
            or exists (select 1 from saved_occurrences s where s.occurrence_id = o.id and s.user_id = auth.uid()))
  ) a (kind, occurrence_id, category_id, address_label, body, actor, status, created_at)
  order by a.created_at desc limit 100
$$;

-- arquivos das minhas publicações, para o app apagar antes de excluir a conta
create function public.my_media() returns setof text
language sql stable security definer set search_path = public, pg_temp as $$
  select s.name from storage.objects s
    join occurrences o on s.name like o.id::text || '/%'
   where s.bucket_id = 'occurrence-media' and o.author_id = auth.uid()
$$;

-- apaga o usuário; perfil, publicações, comentários, votos e pontos saem em cascata
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := require_user();
begin
  delete from auth.users where id = uid;
end $$;

revoke all on function public.my_occurrences(), public.saved_list(), public.my_activity(),
  public.my_media(), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.my_occurrences(), public.saved_list(), public.my_activity(),
  public.my_media(), public.delete_my_account() to authenticated;
