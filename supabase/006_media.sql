-- =====================================================================
-- связь: фото и HTML-страницы в публикациях — одно вложение на публикацию.
-- Запускать после 005_social.sql. Скрипт можно запускать повторно.
-- Файлы сжимает сам браузер до отправки: фото — WebP/JPEG ~100 КБ (сторона до 1080),
-- HTML — gzip. База только проверяет и хранит.
-- =====================================================================

-- ---------- хранилище: публичная корзина media ----------
-- не больше 300 КБ на файл; принимаются только сжатые фото и gzip.
-- HTML лежит сжатым (application/gzip) — по прямой ссылке браузер его не откроет как страницу.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 307200, array['image/webp', 'image/jpeg', 'application/gzip'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- можно ли загрузить ещё файл: не больше 15 в час и 50 в сутки на человека,
-- и вся корзина не больше 900 МБ (бесплатный лимит Supabase — 1 ГБ)
create or replace function public.media_quota_ok()
returns boolean language sql stable security definer set search_path = public, storage as $$
  select
    (select count(*) from storage.objects
      where bucket_id = 'media' and name like auth.uid()::text || '/%' and created_at > now() - interval '1 hour') < 15
    and (select count(*) from storage.objects
      where bucket_id = 'media' and name like auth.uid()::text || '/%' and created_at > now() - interval '1 day') < 50
    and (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects
      where bucket_id = 'media') < 900 * 1024 * 1024
$$;
revoke execute on function public.media_quota_ok() from public, anon;
grant  execute on function public.media_quota_ok() to authenticated;

-- загружать — только в свою папку (<id пользователя>/…); удалять — свои файлы, админ — любые
drop policy if exists "media insert" on storage.objects;
create policy "media insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.media_quota_ok());
drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- публикации: одно вложение (фото или HTML-страница) ----------
alter table public.posts add column if not exists media_type text;
alter table public.posts add column if not exists media_path text;
alter table public.posts add column if not exists media_w    smallint;
alter table public.posts add column if not exists media_h    smallint;
alter table public.posts add column if not exists media_name text;
alter table public.posts add column if not exists media_size int;

alter table public.posts drop constraint if exists posts_media_type;
alter table public.posts add constraint posts_media_type check (media_type in ('photo', 'html'));
-- текст можно не писать, если есть вложение
alter table public.posts drop constraint if exists posts_body_check;
alter table public.posts drop constraint if exists posts_body_or_media;
alter table public.posts add constraint posts_body_or_media
  check (char_length(body) <= 2000 and (char_length(body) >= 1 or media_path is not null));
-- один файл — одна публикация
create unique index if not exists posts_media_path_idx on public.posts (media_path) where media_path is not null;

-- вложение должно лежать в папке автора и уже быть загружено; лишние поля база обнуляет сама
create or replace function public.post_media()
returns trigger language plpgsql security definer set search_path = public, storage as $$
begin
  if new.media_path is null then
    new.media_type := null; new.media_w := null; new.media_h := null;
    new.media_name := null; new.media_size := null;
    return new;
  end if;
  if new.media_type = 'photo' then
    if new.media_path !~ ('^' || new.author_id::text || '/[0-9a-f-]{36}\.(webp|jpg)$')
       or coalesce(new.media_w, 0) not between 1 and 4096
       or coalesce(new.media_h, 0) not between 1 and 4096 then
      raise exception 'Неверное фото' using errcode = 'PT403';
    end if;
    new.media_name := null; new.media_size := null;
  elsif new.media_type = 'html' then
    if new.media_path !~ ('^' || new.author_id::text || '/[0-9a-f-]{36}\.html\.gz$') then
      raise exception 'Неверный файл' using errcode = 'PT403';
    end if;
    new.media_w := null; new.media_h := null;
    new.media_name := left(coalesce(nullif(btrim(new.media_name), ''), 'page.html'), 100);
    new.media_size := least(greatest(coalesce(new.media_size, 0), 0), 10485760);
  else
    raise exception 'Неверное вложение' using errcode = 'PT403';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'media' and o.name = new.media_path) then
    raise exception 'Файл не найден' using errcode = 'PT404';
  end if;
  return new;
end $$;
drop trigger if exists c_post_media on public.posts;
create trigger c_post_media before insert on public.posts
  for each row execute function public.post_media();
revoke execute on function public.post_media() from public, anon, authenticated;

-- лента: поля вложения (новые колонки — в конце)
create or replace view public.post_feed with (security_invoker = true) as
select
  p.id, p.body, p.created_at, p.author_id,
  pr.username, pr.name, pr.color,
  (select count(*) from public.likes l where l.post_id = p.id)::int     as likes,
  (select count(*) from public.comments c where c.post_id = p.id)::int  as comments,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked,
  pr.verified,
  (select count(*) from public.reposts r where r.post_id = p.id)::int   as reposts,
  exists (select 1 from public.reposts r where r.post_id = p.id and r.user_id = auth.uid()) as reposted,
  p.media_type, p.media_path, p.media_w, p.media_h, p.media_name, p.media_size
from public.posts p
join public.profiles pr on pr.id = p.author_id;

-- функции, которые отдают строки ленты, — пересоздаём под новые колонки (тело то же)
create or replace function public.recommended_feed(p_limit int default 30, p_offset int default 0)
returns setof public.post_feed language sql stable security invoker set search_path = public as $$
  select f.* from public.post_feed f
  order by
    (f.likes * 2 + f.comments * 3 + f.reposts * 4 + 1
      + case when exists (select 1 from public.follows fo
                          where fo.follower_id = auth.uid() and fo.following_id = f.author_id)
             then 5 else 0 end)
    / power(greatest(extract(epoch from (now() - f.created_at)) / 3600, 0) + 2, 1.5) desc,
    f.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
revoke execute on function public.recommended_feed(int, int) from public, anon;
grant  execute on function public.recommended_feed(int, int) to authenticated;

create or replace function public.user_reposts(p_user uuid, p_limit int default 30)
returns setof public.post_feed language sql stable security invoker set search_path = public as $$
  select f.* from public.reposts r
  join public.post_feed f on f.id = r.post_id
  where r.user_id = p_user
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 50)
$$;
revoke execute on function public.user_reposts(uuid, int) from public, anon;
grant  execute on function public.user_reposts(uuid, int) to authenticated;

-- ---------- админ-панель: сколько места занимают файлы ----------
create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public, storage as $$
begin
  if not public.is_admin() then
    raise exception 'Нет доступа' using errcode = 'PT403';
  end if;
  return json_build_object(
    'users',          (select count(*) from public.profiles where username is not null),
    'users_today',    (select count(*) from public.profiles where username is not null and created_at > now() - interval '1 day'),
    'posts',          (select count(*) from public.posts),
    'posts_today',    (select count(*) from public.posts where created_at > now() - interval '1 day'),
    'comments',       (select count(*) from public.comments),
    'likes',          (select count(*) from public.likes),
    'chats',          (select count(*) from public.chats),
    'messages',       (select count(*) from public.messages),
    'messages_today', (select count(*) from public.messages where created_at > now() - interval '1 day'),
    'verified',       (select count(*) from public.profiles where verified),
    'media_files',    (select count(*) from storage.objects where bucket_id = 'media'),
    'media_bytes',    (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'media')
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant  execute on function public.admin_stats() to authenticated;

notify pgrst, 'reload schema';
