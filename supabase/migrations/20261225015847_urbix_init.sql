-- URBIX MVP: esquema inicial (projeto Supabase novo)

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- ───────────── Tipos ─────────────
create type public.media_type        as enum ('video', 'photo', 'text');
create type public.occurrence_status as enum ('active', 'verifying', 'resolved', 'stale');
create type public.moderation_status as enum ('draft', 'approved', 'hidden', 'rejected');
create type public.verdict           as enum ('still_there', 'resolved');

-- ───────────── Tabelas ─────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) <= 60),
  avatar_path  text check (avatar_path like id::text || '/%'),
  xp           integer not null default 0,
  created_at   timestamptz not null default now()
);

create table public.levels (
  level  smallint primary key,
  name   text not null,
  min_xp integer not null unique
);
insert into public.levels values (1, 'Novato', 0), (2, 'Colaborador', 100), (3, 'Colaborador experiente', 500);

create table public.categories (
  id          text primary key,
  label       text not null,
  stale_after interval not null,
  sort_order  smallint not null
);
insert into public.categories values
  ('traffic_accident', 'Acidente de trânsito',  '3 hours',  1),
  ('pothole',          'Buraco na via',         '30 days',  2),
  ('broken_signal',    'Semáforo com defeito',  '24 hours', 3),
  ('flood',            'Alagamento',            '6 hours',  4),
  ('risk_area',        'Área de risco',         '7 days',   5),
  ('weather',          'Evento climático',      '6 hours',  6),
  ('public_safety',    'Segurança pública',     '3 hours',  7),
  ('road_blocked',     'Via bloqueada',         '12 hours', 8),
  ('road_object',      'Objeto na via',         '3 hours',  9),
  ('urban_works',      'Manutenção urbana',     '7 days',  10);

create table public.occurrences (
  id                uuid primary key default gen_random_uuid(),
  author_id         uuid not null references public.profiles (id) on delete cascade,
  category_id       text not null references public.categories (id),
  media_type        public.media_type not null default 'video',
  media_path        text,
  thumbnail_path    text,
  description       text check (char_length(description) <= 500),
  location          extensions.geography(point, 4326) not null,
  address_label     text check (char_length(address_label) <= 160),
  is_anonymous      boolean not null default false,
  status            public.occurrence_status not null default 'verifying',
  corroborated      boolean not null default false,
  moderation        public.moderation_status not null default 'draft',
  still_there_count integer not null default 0,
  resolved_count    integer not null default 0,
  comment_count     integer not null default 0,
  happened_at       timestamptz,                       -- informado pelo autor
  created_at        timestamptz not null default now(),-- envio
  published_at      timestamptz,
  last_evidence_at  timestamptz not null default now(),
  deleted_at        timestamptz
);
create index occurrences_location_idx on public.occurrences using gist (location);
create index occurrences_feed_idx on public.occurrences (published_at desc, id desc)
  where moderation = 'approved' and deleted_at is null;
create index occurrences_author_idx on public.occurrences (author_id, created_at desc);

-- Não guarda a posição de quem votou, só a distância.
create table public.validations (
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  verdict       public.verdict not null,
  distance_m    real not null,
  updated_at    timestamptz not null default now(),
  primary key (occurrence_id, user_id)
);
create index validations_user_idx on public.validations (user_id);

create table public.comments (
  id            uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  author_id     uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (char_length(btrim(body)) between 1 and 280),
  hidden        boolean not null default false,
  created_at    timestamptz not null default now()
);
create index comments_occurrence_idx on public.comments (occurrence_id, created_at);
create index comments_author_idx on public.comments (author_id, created_at);

create table public.occurrence_events (
  id            bigint generated always as identity primary key,
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  kind          text not null check (kind in ('published', 'status_changed', 'corroborated')),
  status        public.occurrence_status,
  created_at    timestamptz not null default now()
);
create index occurrence_events_idx on public.occurrence_events (occurrence_id, created_at);

create table public.points_ledger (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in ('report', 'report_corroborated', 'validation')),
  points        integer not null,
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (user_id, kind, occurrence_id)
);

create table public.reports (
  id            bigint generated always as identity primary key,
  reporter_id   uuid not null references public.profiles (id) on delete cascade,
  occurrence_id uuid references public.occurrences (id) on delete cascade,
  comment_id    uuid references public.comments (id) on delete cascade,
  reason        text not null check (char_length(reason) between 3 and 300),
  created_at    timestamptz not null default now(),
  check (num_nonnulls(occurrence_id, comment_id) = 1),
  unique (reporter_id, occurrence_id),
  unique (reporter_id, comment_id)
);

create table public.saved_occurrences (
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, occurrence_id)
);

-- ───────────── Gatilhos ─────────────
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- nome aleatório, sem derivar do e-mail nem do id
  insert into profiles (id, username)
  values (new.id, 'user_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.sync_xp() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    update profiles set xp = xp + new.points where id = new.user_id;
  else
    update profiles set xp = xp - old.points where id = old.user_id;
  end if;
  return null;
end $$;
create trigger points_sync after insert or delete on public.points_ledger
  for each row execute function public.sync_xp();

-- contador correto também quando uma conta é excluída (cascata)
create function public.sync_comment_count() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid := coalesce(new.occurrence_id, old.occurrence_id);
begin
  update occurrences
     set comment_count = (select count(*) from comments where occurrence_id = v_id and not hidden)
   where id = v_id;
  return null;
end $$;
create trigger comments_count after insert or delete or update of hidden on public.comments
  for each row execute function public.sync_comment_count();

-- ───────────── Funções auxiliares ─────────────
create function public.require_user() returns uuid
language plpgsql stable set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return auth.uid();
end $$;

-- "stale" é calculado na leitura: dispensa tarefa agendada.
create function public.effective_status(o public.occurrences) returns public.occurrence_status
language sql stable set search_path = public, pg_temp as $$
  select case
    when o.status <> 'resolved'
     and o.last_evidence_at < now() - (select c.stale_after from categories c where c.id = o.category_id)
    then 'stale'::occurrence_status
    else o.status
  end
$$;

create function public.is_visible(p_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from occurrences
                 where id = p_id and moderation = 'approved' and deleted_at is null)
$$;

-- usadas pelas políticas do Storage (recebem a pasta como texto)
create function public.can_read_media(p_folder text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from occurrences
                 where id::text = p_folder and deleted_at is null
                   and (moderation = 'approved' or author_id = auth.uid()))
$$;

create function public.can_upload_media(p_folder text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from occurrences
                 where id::text = p_folder and author_id = auth.uid()
                   and moderation = 'draft' and deleted_at is null)
$$;

create function public.owns_media(p_folder text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from occurrences
                 where id::text = p_folder and author_id = auth.uid())
$$;

-- ───────────── Publicação ─────────────
create function public.create_occurrence(
  p_category text, p_lat double precision, p_lng double precision,
  p_media_type public.media_type default 'video', p_description text default null,
  p_anonymous boolean default false, p_happened_at timestamptz default null,
  p_address text default null
) returns uuid
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare uid uuid := require_user(); new_id uuid;
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;
  -- trava por usuário para o limite não ser burlado em paralelo
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from occurrences
      where author_id = uid and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited';
  end if;

  insert into occurrences (author_id, category_id, media_type, description, location,
                           address_label, is_anonymous, happened_at)
  values (uid, p_category, p_media_type, nullif(btrim(p_description), ''),
          st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
          p_address, coalesce(p_anonymous, false), p_happened_at)
  returning id into new_id;
  return new_id;
end $$;

create function public.publish_occurrence(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := require_user(); o occurrences; v_media text; v_thumb text;
begin
  select * into o from occurrences
   where id = p_id and author_id = uid and moderation = 'draft' and deleted_at is null
   for update;
  if not found then raise exception 'not_found'; end if;

  select name into v_media from storage.objects
   where bucket_id = 'occurrence-media'
     and name = any (case o.media_type
           when 'video' then array[p_id || '/video.mp4', p_id || '/video.mov']
           when 'photo' then array[p_id || '/photo.jpg']
           else array[]::text[] end)
   limit 1;
  if o.media_type <> 'text' and v_media is null then raise exception 'media_missing'; end if;
  if o.media_type = 'text' and o.description is null then raise exception 'description_required'; end if;

  select name into v_thumb from storage.objects
   where bucket_id = 'occurrence-media' and name = p_id || '/thumb.jpg';

  update occurrences set media_path = v_media, thumbnail_path = v_thumb,
         moderation = 'approved', published_at = now(), last_evidence_at = now()
   where id = p_id;
  insert into occurrence_events (occurrence_id, kind, status) values (p_id, 'published', o.status);
  insert into points_ledger (user_id, kind, points, occurrence_id)
  values (uid, 'report', 5, p_id) on conflict do nothing;
end $$;

-- O app deve remover os arquivos do Storage antes de chamar.
create function public.delete_occurrence(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := require_user();
begin
  update occurrences set deleted_at = now(), media_path = null, thumbnail_path = null
   where id = p_id and author_id = uid and deleted_at is null;
  if not found then raise exception 'not_found'; end if;
  delete from points_ledger where occurrence_id = p_id;
end $$;

-- ───────────── Leitura ─────────────
create type public.occurrence_card as (
  id uuid, category_id text, media_type public.media_type, media_path text, thumbnail_path text,
  description text, address_label text, lat double precision, lng double precision,
  distance_m double precision, status public.occurrence_status, corroborated boolean,
  still_there_count integer, resolved_count integer, comment_count integer,
  happened_at timestamptz, published_at timestamptz,
  author_username text, author_avatar_path text, is_mine boolean
);

create function public.to_card(o public.occurrences, p_from extensions.geography)
returns public.occurrence_card
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select o.id, o.category_id, o.media_type, o.media_path, o.thumbnail_path,
         o.description, o.address_label,
         st_y(o.location::geometry), st_x(o.location::geometry),
         st_distance(o.location, p_from),
         effective_status(o), o.corroborated,
         o.still_there_count, o.resolved_count, o.comment_count,
         o.happened_at, o.published_at,
         case when o.is_anonymous then null else p.username end,
         case when o.is_anonymous then null else p.avatar_path end,
         o.author_id = auth.uid()
    from profiles p where p.id = o.author_id
$$;

-- Paginação: enviar published_at e id do último item recebido.
create function public.feed_nearby(
  p_lat double precision, p_lng double precision, p_radius_m integer default 5000,
  p_before timestamptz default null, p_before_id uuid default null, p_limit integer default 10
) returns setof public.occurrence_card
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare here geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
begin
  perform require_user();
  return query
    select c.* from occurrences o, lateral to_card(o, here) c
     where o.moderation = 'approved' and o.deleted_at is null
       and st_dwithin(o.location, here, least(greatest(p_radius_m, 100), 50000))
       and (p_before is null or (o.published_at, o.id) < (p_before, p_before_id))
     order by o.published_at desc, o.id desc
     limit least(greatest(p_limit, 1), 30);
end $$;

-- Só ocorrências não encerradas e com atualização recente.
create function public.map_nearby(
  p_lat double precision, p_lng double precision, p_radius_m integer default 5000
) returns setof public.occurrence_card
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare here geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
begin
  perform require_user();
  return query
    select c.* from occurrences o, lateral to_card(o, here) c
     where o.moderation = 'approved' and o.deleted_at is null
       and st_dwithin(o.location, here, least(greatest(p_radius_m, 100), 50000))
       and effective_status(o) in ('active', 'verifying')
     order by o.published_at desc
     limit 200;
end $$;

create function public.get_occurrence(p_id uuid) returns setof public.occurrence_card
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
begin
  perform require_user();
  return query
    select c.* from occurrences o, lateral to_card(o, o.location) c
     where o.id = p_id and o.deleted_at is null
       and (o.moderation = 'approved' or o.author_id = auth.uid());
end $$;

create function public.list_events(p_id uuid)
returns table (kind text, status public.occurrence_status, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select e.kind, e.status, e.created_at from occurrence_events e
   where e.occurrence_id = p_id and auth.uid() is not null and is_visible(p_id)
   order by e.created_at
$$;

-- ───────────── Validação comunitária ─────────────
create function public.validate_occurrence(
  p_id uuid, p_verdict public.verdict,
  p_lat double precision, p_lng double precision, p_accuracy_m real
) returns public.occurrence_status
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  uid uuid := require_user(); o occurrences; d real; v_window interval;
  n_still int; n_resolved int; new_status occurrence_status; now_corroborated boolean;
begin
  if p_verdict is null or p_lat is null or p_lng is null or p_accuracy_m is null
     or p_accuracy_m < 0 or p_accuracy_m > 50 then
    raise exception 'imprecise_location';
  end if;
  select * into o from occurrences
   where id = p_id and moderation = 'approved' and deleted_at is null for update;
  if not found then raise exception 'not_found'; end if;
  if o.author_id = uid then raise exception 'own_occurrence'; end if;

  d := st_distance(o.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography);
  if d > 100 then raise exception 'too_far'; end if;

  insert into validations (occurrence_id, user_id, verdict, distance_m)
  values (p_id, uid, p_verdict, d)
  on conflict (occurrence_id, user_id)
  do update set verdict = excluded.verdict, distance_m = excluded.distance_m, updated_at = now();

  select stale_after into v_window from categories where id = o.category_id;
  select count(*) filter (where verdict = 'still_there'),
         count(*) filter (where verdict = 'resolved')
    into n_still, n_resolved
    from validations where occurrence_id = p_id and updated_at > now() - v_window;

  new_status := case
    when n_resolved >= 3 and n_resolved > n_still then 'resolved'
    when n_still >= 1 and n_still > n_resolved then 'active'
    else 'verifying' end;
  now_corroborated := o.corroborated or n_still >= 2;

  update occurrences set still_there_count = n_still, resolved_count = n_resolved,
         status = new_status, corroborated = now_corroborated, last_evidence_at = now()
   where id = p_id;

  if new_status <> o.status then
    insert into occurrence_events (occurrence_id, kind, status)
    values (p_id, 'status_changed', new_status);
  end if;
  if now_corroborated and not o.corroborated then
    insert into occurrence_events (occurrence_id, kind) values (p_id, 'corroborated');
    insert into points_ledger (user_id, kind, points, occurrence_id)
    values (o.author_id, 'report_corroborated', 15, p_id) on conflict do nothing;
  end if;

  -- no máximo 10 validações pontuadas por dia
  if (select count(*) from points_ledger where user_id = uid and kind = 'validation'
        and created_at > now() - interval '1 day') < 10 then
    insert into points_ledger (user_id, kind, points, occurrence_id)
    values (uid, 'validation', 3, p_id) on conflict do nothing;
  end if;
  return new_status;
end $$;

-- ───────────── Comentários e denúncias ─────────────
create function public.add_comment(p_occurrence uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := require_user(); new_id uuid;
begin
  if not is_visible(p_occurrence) then raise exception 'not_found'; end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from comments
      where author_id = uid and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'rate_limited';
  end if;
  insert into comments (occurrence_id, author_id, body)
  values (p_occurrence, uid, btrim(p_body)) returning id into new_id;
  return new_id;
end $$;

create function public.list_comments(p_occurrence uuid)
returns table (id uuid, body text, created_at timestamptz,
               author_username text, author_avatar_path text, is_mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id, c.body, c.created_at,
         -- o autor de um post anônimo continua anônimo nos próprios comentários
         case when o.is_anonymous and c.author_id = o.author_id then null else p.username end,
         case when o.is_anonymous and c.author_id = o.author_id then null else p.avatar_path end,
         c.author_id = auth.uid()
    from comments c
    join occurrences o on o.id = c.occurrence_id
    join profiles p on p.id = c.author_id
   where c.occurrence_id = p_occurrence and not c.hidden
     and auth.uid() is not null and is_visible(p_occurrence)
   order by c.created_at
   limit 200
$$;

create function public.report_content(p_reason text, p_occurrence uuid default null, p_comment uuid default null)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := require_user();
begin
  insert into reports (reporter_id, occurrence_id, comment_id, reason)
  values (uid, p_occurrence, p_comment, p_reason) on conflict do nothing;

  if (select count(*) from reports where occurrence_id = p_occurrence) >= 3 then
    update occurrences set moderation = 'hidden' where id = p_occurrence and moderation = 'approved';
  end if;
  if (select count(*) from reports where comment_id = p_comment) >= 3 then
    update comments set hidden = true where id = p_comment and not hidden;
  end if;
end $$;

create function public.get_my_profile()
returns table (username text, display_name text, avatar_path text,
               xp integer, level smallint, level_name text, next_level_xp integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.username, p.display_name, p.avatar_path, p.xp, l.level, l.name,
         (select min(min_xp) from levels where min_xp > p.xp)
    from profiles p
    join lateral (select * from levels where min_xp <= greatest(p.xp, 0)
                  order by min_xp desc limit 1) l on true
   where p.id = auth.uid()
$$;

-- ───────────── Permissões e RLS ─────────────
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

alter table public.profiles          enable row level security;
alter table public.levels            enable row level security;
alter table public.categories        enable row level security;
alter table public.occurrences       enable row level security;
alter table public.validations       enable row level security;
alter table public.comments          enable row level security;
alter table public.occurrence_events enable row level security;
alter table public.points_ledger     enable row level security;
alter table public.reports           enable row level security;
alter table public.saved_occurrences enable row level security;

-- occurrences, comments, occurrence_events e reports: sem política, só via RPC.
grant select (id, username, display_name, avatar_path) on public.profiles to authenticated;
grant update (username, display_name, avatar_path)     on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.categories, public.levels, public.validations, public.points_ledger to authenticated;
create policy categories_read on public.categories for select to authenticated using (true);
create policy levels_read on public.levels for select to authenticated using (true);
create policy validations_own on public.validations for select to authenticated
  using (user_id = (select auth.uid()));
create policy points_own on public.points_ledger for select to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on public.saved_occurrences to authenticated;
create policy saved_read on public.saved_occurrences for select to authenticated
  using (user_id = (select auth.uid()));
create policy saved_insert on public.saved_occurrences for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_visible(occurrence_id));
create policy saved_delete on public.saved_occurrences for delete to authenticated
  using (user_id = (select auth.uid()));

grant execute on function
  public.create_occurrence(text, double precision, double precision, public.media_type, text, boolean, timestamptz, text),
  public.publish_occurrence(uuid),
  public.delete_occurrence(uuid),
  public.feed_nearby(double precision, double precision, integer, timestamptz, uuid, integer),
  public.map_nearby(double precision, double precision, integer),
  public.get_occurrence(uuid),
  public.list_events(uuid),
  public.validate_occurrence(uuid, public.verdict, double precision, double precision, real),
  public.add_comment(uuid, text),
  public.list_comments(uuid),
  public.report_content(text, uuid, uuid),
  public.get_my_profile(),
  -- necessárias para as políticas
  public.is_visible(uuid),
  public.can_read_media(text),
  public.can_upload_media(text),
  public.owns_media(text)
to authenticated;

-- ───────────── Storage ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('occurrence-media', 'occurrence-media', false, 52428800, array['video/mp4', 'video/quicktime', 'image/jpeg']),
  ('avatars',          'avatars',          true,   2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'occurrence-media' and public.can_read_media((storage.foldername(name))[1]));

create policy media_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'occurrence-media'
    and public.can_upload_media((storage.foldername(name))[1])
    and array_length(storage.foldername(name), 1) = 1
    and storage.filename(name) in ('video.mp4', 'video.mov', 'photo.jpg', 'thumb.jpg')
  );

create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'occurrence-media' and public.owns_media((storage.foldername(name))[1]));

create policy avatar_read_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatar_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatar_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
