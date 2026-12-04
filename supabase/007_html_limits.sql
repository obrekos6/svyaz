-- =====================================================================
-- связь: HTML-страницы до 5 МБ, у аккаунтов с галочкой — до 25 МБ.
-- Запускать после 006_media.sql. Скрипт можно запускать повторно.
-- Размер проверяет само хранилище: у каждой корзины свой предел, а в корзину
-- для больших файлов пускает только аккаунты с галочкой.
-- =====================================================================

-- html — для всех, html-xl — только с галочкой. Файлы лежат сжатыми (gzip),
-- предел корзины чуть больше лимита: сжатый файл бывает на пару байт больше исходника.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('html',    'html',    true,  5505024, array['application/gzip']),
  ('html-xl', 'html-xl', true, 27525120, array['application/gzip'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- есть ли у вошедшего галочка
create or replace function public.is_verified()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select verified from public.profiles where id = auth.uid()), false)
$$;
revoke execute on function public.is_verified() from public, anon;
grant  execute on function public.is_verified() to authenticated;

-- можно ли загрузить ещё файл: не больше 15 в час и 50 в сутки, за сутки не больше
-- 30 МБ (с галочкой — 150 МБ), и все файлы вместе — не больше 900 МБ (бесплатно — 1 ГБ)
create or replace function public.media_quota_ok()
returns boolean language sql stable security definer set search_path = public, storage as $$
  with mine as (
    select o.created_at, coalesce((o.metadata->>'size')::bigint, 0) as size
    from storage.objects o
    where o.bucket_id in ('media', 'html', 'html-xl')
      and o.name like auth.uid()::text || '/%'
      and o.created_at > now() - interval '1 day'
  )
  select
    (select count(*) from mine where created_at > now() - interval '1 hour') < 15
    and (select count(*) from mine) < 50
    and (select coalesce(sum(size), 0) from mine)
        < (case when public.is_verified() then 150 else 30 end) * 1048576::bigint
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o
         where o.bucket_id in ('media', 'html', 'html-xl')) < 900 * 1048576::bigint
$$;
revoke execute on function public.media_quota_ok() from public, anon;
grant  execute on function public.media_quota_ok() to authenticated;

-- загружать — только в свою папку; в html-xl — только с галочкой. Удалять — свои, админ — любые
drop policy if exists "media insert" on storage.objects;
create policy "media insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('media', 'html', 'html-xl')
    and (storage.foldername(name))[1] = auth.uid()::text
    and (bucket_id <> 'html-xl' or public.is_verified())
    and public.media_quota_ok());
drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select to authenticated
  using (bucket_id in ('media', 'html', 'html-xl')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete to authenticated
  using (bucket_id in ('media', 'html', 'html-xl')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- проверка вложения при публикации.
-- Пути: фото — «<id>/<uuid>.webp|jpg» (корзина media);
-- HTML — «html/<id>/<uuid>.html.gz» или «html-xl/<id>/<uuid>.html.gz»
-- (и старый вид «<id>/<uuid>.html.gz» в media — так прикрепляла версия 1.2.1, до 1 МБ).
create or replace function public.post_media()
returns trigger language plpgsql security definer set search_path = public, storage as $$
declare
  uid text := new.author_id::text;
  bkt text;
  obj text;
  lim bigint;
begin
  if new.media_path is null then
    new.media_type := null; new.media_w := null; new.media_h := null;
    new.media_name := null; new.media_size := null;
    return new;
  end if;
  if new.media_type = 'photo' then
    if new.media_path !~ ('^' || uid || '/[0-9a-f-]{36}\.(webp|jpg)$')
       or coalesce(new.media_w, 0) not between 1 and 4096
       or coalesce(new.media_h, 0) not between 1 and 4096 then
      raise exception 'Неверное фото' using errcode = 'PT403';
    end if;
    bkt := 'media'; obj := new.media_path;
    new.media_name := null; new.media_size := null;
  elsif new.media_type = 'html' then
    if new.media_path ~ ('^html-xl/' || uid || '/[0-9a-f-]{36}\.html\.gz$') then
      if not coalesce((select verified from public.profiles where id = new.author_id), false) then
        raise exception 'HTML больше 5 МБ — только для аккаунтов с галочкой' using errcode = 'PT403';
      end if;
      bkt := 'html-xl'; lim := 26214400;
    elsif new.media_path ~ ('^html/' || uid || '/[0-9a-f-]{36}\.html\.gz$') then
      bkt := 'html'; lim := 5242880;
    elsif new.media_path ~ ('^' || uid || '/[0-9a-f-]{36}\.html\.gz$') then
      bkt := 'media'; lim := 1048576;
    else
      raise exception 'Неверный файл' using errcode = 'PT403';
    end if;
    if coalesce(new.media_size, 0) not between 1 and lim then
      raise exception 'HTML-файл слишком большой' using errcode = 'PT403';
    end if;
    obj := regexp_replace(new.media_path, '^html(-xl)?/', '');
    new.media_w := null; new.media_h := null;
    new.media_name := left(coalesce(nullif(btrim(new.media_name), ''), 'page.html'), 100);
  else
    raise exception 'Неверное вложение' using errcode = 'PT403';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = bkt and o.name = obj) then
    raise exception 'Файл не найден' using errcode = 'PT404';
  end if;
  return new;
end $$;
drop trigger if exists c_post_media on public.posts;
create trigger c_post_media before insert on public.posts
  for each row execute function public.post_media();
revoke execute on function public.post_media() from public, anon, authenticated;

-- админ-панель: файлы во всех трёх корзинах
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
    'media_files',    (select count(*) from storage.objects where bucket_id in ('media', 'html', 'html-xl')),
    'media_bytes',    (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects
                        where bucket_id in ('media', 'html', 'html-xl'))
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant  execute on function public.admin_stats() to authenticated;

notify pgrst, 'reload schema';
