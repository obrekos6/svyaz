-- =====================================================================
-- связь: админы, галочка подтверждённого аккаунта, модерация.
-- Запускать после 003_security.sql. Скрипт можно запускать повторно.
-- =====================================================================

-- ---------- админы ----------
-- список админов меняется только из SQL Editor: у сайта нет прав ни добавить, ни убрать админа
create table if not exists public.admins (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "admins read own" on public.admins;
create policy "admins read own" on public.admins for select to authenticated using (user_id = auth.uid());
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated;

-- ---------- галочка ----------
alter table public.profiles add column if not exists verified boolean not null default false;

-- поставить или снять галочку может только админ — даже если права на колонку когда-нибудь вернут
create or replace function public.guard_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.verified is distinct from old.verified and auth.uid() is not null and not public.is_admin() then
    new.verified := old.verified;
  end if;
  return new;
end $$;
drop trigger if exists a_guard_verified on public.profiles;
create trigger a_guard_verified before update on public.profiles
  for each row execute function public.guard_verified();
revoke execute on function public.guard_verified() from public, anon, authenticated;

-- лента: у публикаций видна галочка автора (новая колонка — в конце)
create or replace view public.post_feed with (security_invoker = true) as
select
  p.id, p.body, p.created_at, p.author_id,
  pr.username, pr.name, pr.color,
  (select count(*) from public.likes l where l.post_id = p.id)::int     as likes,
  (select count(*) from public.comments c where c.post_id = p.id)::int  as comments,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked,
  pr.verified
from public.posts p
join public.profiles pr on pr.id = p.author_id;

-- «Для Вас» — заново поверх обновлённой ленты (как в 003: устойчиво к датам, не больше 50 за раз)
create or replace function public.recommended_feed(p_limit int default 30, p_offset int default 0)
returns setof public.post_feed language sql stable security invoker set search_path = public as $$
  select f.* from public.post_feed f
  order by
    (f.likes * 2 + f.comments * 3 + 1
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

-- ---------- модерация: админ может удалить любую публикацию и комментарий ----------
drop policy if exists "posts delete" on public.posts;
create policy "posts delete" on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());
drop policy if exists "comments delete" on public.comments;
create policy "comments delete" on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- ---------- функции админ-панели ----------
create or replace function public.admin_set_verified(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Нет доступа' using errcode = 'PT403';
  end if;
  update public.profiles set verified = coalesce(p_on, false) where id = p_user;
end $$;

-- только количества — содержимое чужих переписок админу не видно
create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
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
    'verified',       (select count(*) from public.profiles where verified)
  );
end $$;

revoke execute on function public.admin_set_verified(uuid, boolean) from public, anon;
revoke execute on function public.admin_stats()                     from public, anon;
grant  execute on function public.admin_set_verified(uuid, boolean) to authenticated;
grant  execute on function public.admin_stats()                     to authenticated;

-- ---------- назначить админа ----------
-- Подставьте свою почту, раскомментируйте две строки ниже и выполните:
-- insert into public.admins (user_id) select id from auth.users where email = 'почта@example.com' on conflict do nothing;
-- update public.profiles set verified = true where id in (select user_id from public.admins);

notify pgrst, 'reload schema';
