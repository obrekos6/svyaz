-- =====================================================================
-- связь: закрываем дыры в базе. Запускать целиком в SQL Editor.
-- Скрипт можно запускать повторно.
--   1. Даты ставит только база — подделать created_at нельзя.
--   2. Лента «Для Вас» не падает от странных дат, у неё есть потолок выдачи.
--   3. Ограничения частоты: публикации, комментарии, сообщения, лайки,
--      подписки, новые чаты.
--   4. Пустой чат видит только тот, кто его открыл.
--   5. Прочтения можно ставить только в своих чатах.
--   6. Из профиля можно менять только имя, юзернейм и «о себе».
--   7. Анониму не доступны даже функции; лишние права убраны.
-- =====================================================================

-- ---------- 1. даты ставит база ----------
create or replace function public.stamp_created_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.created_at := now();
  return new;
end $$;

drop trigger if exists a_stamp_created_at on public.posts;
create trigger a_stamp_created_at before insert on public.posts
  for each row execute function public.stamp_created_at();
drop trigger if exists a_stamp_created_at on public.comments;
create trigger a_stamp_created_at before insert on public.comments
  for each row execute function public.stamp_created_at();
drop trigger if exists a_stamp_created_at on public.messages;
create trigger a_stamp_created_at before insert on public.messages
  for each row execute function public.stamp_created_at();
drop trigger if exists a_stamp_created_at on public.likes;
create trigger a_stamp_created_at before insert on public.likes
  for each row execute function public.stamp_created_at();
drop trigger if exists a_stamp_created_at on public.follows;
create trigger a_stamp_created_at before insert on public.follows
  for each row execute function public.stamp_created_at();

-- отметка «прочитано» не может быть из будущего
create or replace function public.clamp_read_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.read_at := least(coalesce(new.read_at, now()), now());
  return new;
end $$;

drop trigger if exists a_clamp_read_at on public.chat_reads;
create trigger a_clamp_read_at before insert or update on public.chat_reads
  for each row execute function public.clamp_read_at();

-- то, что уже успели подделать, возвращаем в настоящее
update public.posts      set created_at = now() where created_at > now();
update public.comments   set created_at = now() where created_at > now();
update public.messages   set created_at = now() where created_at > now();
update public.likes      set created_at = now() where created_at > now();
update public.follows    set created_at = now() where created_at > now();
update public.profiles   set created_at = now() where created_at > now();
update public.chats      set last_at    = now() where last_at    > now();
update public.chat_reads set read_at    = now() where read_at    > now();

-- ---------- 3. ограничения частоты ----------
-- аргументы триггера: колонка автора, сколько можно за минуту, сколько за сутки
create or replace function public.rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid     uuid := auth.uid();
  per_min int  := tg_argv[1]::int;
  per_day int  := tg_argv[2]::int;
  n_min   int;
  n_day   int;
begin
  if uid is null then return new; end if;  -- из SQL Editor и сервисным ключом — без ограничений
  execute format(
    'select count(*) filter (where created_at > now() - interval ''1 minute''), count(*)
       from public.%I where %I = $1 and created_at > now() - interval ''1 day''',
    tg_table_name, tg_argv[0])
    into n_min, n_day using uid;
  if n_min >= per_min or n_day >= per_day then
    raise exception 'Слишком часто. Подождите немного' using errcode = 'PT429';
  end if;
  return new;
end $$;

create index if not exists comments_author_idx  on public.comments (author_id, created_at);
create index if not exists messages_sender_idx  on public.messages (sender_id, created_at);
create index if not exists likes_user_idx       on public.likes (user_id, created_at);
create index if not exists follows_follower_idx on public.follows (follower_id, created_at);

drop trigger if exists b_rate_limit on public.posts;
create trigger b_rate_limit before insert on public.posts
  for each row execute function public.rate_limit('author_id', '5', '100');
drop trigger if exists b_rate_limit on public.comments;
create trigger b_rate_limit before insert on public.comments
  for each row execute function public.rate_limit('author_id', '15', '500');
drop trigger if exists b_rate_limit on public.messages;
create trigger b_rate_limit before insert on public.messages
  for each row execute function public.rate_limit('sender_id', '40', '3000');
drop trigger if exists b_rate_limit on public.likes;
create trigger b_rate_limit before insert on public.likes
  for each row execute function public.rate_limit('user_id', '60', '1000');
drop trigger if exists b_rate_limit on public.follows;
create trigger b_rate_limit before insert on public.follows
  for each row execute function public.rate_limit('follower_id', '30', '500');

-- ---------- 4. чаты: кто открыл и когда; не больше 30 новых чатов в сутки ----------
alter table public.chats add column if not exists created_by uuid references public.profiles(id) on delete set null;
alter table public.chats add column if not exists created_at timestamptz not null default now();
create index if not exists chats_created_by_idx on public.chats (created_by, created_at);

create or replace function public.open_chat(p_other uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  a uuid; b uuid; cid bigint;
begin
  if me is null or p_other is null or p_other = me then
    raise exception 'bad chat';
  end if;
  a := least(me, p_other); b := greatest(me, p_other);
  select id into cid from public.chats where user_a = a and user_b = b;
  if cid is not null then return cid; end if;
  if (select count(*) from public.chats
      where created_by = me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Слишком много новых чатов. Попробуйте завтра' using errcode = 'PT429';
  end if;
  insert into public.chats (user_a, user_b, created_by) values (a, b, me)
    on conflict (user_a, user_b) do nothing;
  select id into cid from public.chats where user_a = a and user_b = b;
  return cid;
end $$;

-- список чатов: пустой чат показываем только тому, кто его открыл;
-- «прочитано собеседником» — одно значение, даже если строк вдруг несколько
create or replace function public.my_chats()
returns table (
  id bigint, other_id uuid,
  last_body text, last_sender uuid, last_at timestamptz,
  unread int, other_read_at timestamptz
) language sql stable security invoker set search_path = public as $$
  select
    c.id,
    case when c.user_a = auth.uid() then c.user_b else c.user_a end,
    m.body, m.sender_id, coalesce(m.created_at, c.last_at),
    (select count(*) from public.messages x
       where x.chat_id = c.id and x.sender_id <> auth.uid()
         and x.created_at > coalesce((select max(r.read_at) from public.chat_reads r
                                      where r.chat_id = c.id and r.user_id = auth.uid()), 'epoch'))::int,
    (select max(r.read_at) from public.chat_reads r
       where r.chat_id = c.id and r.user_id <> auth.uid()
         and r.user_id in (c.user_a, c.user_b))
  from public.chats c
  left join lateral (
    select body, sender_id, created_at from public.messages
    where chat_id = c.id order by created_at desc limit 1
  ) m on true
  where auth.uid() in (c.user_a, c.user_b)
    and (m.created_at is not null or c.created_by is null or c.created_by = auth.uid())
  order by coalesce(m.created_at, c.last_at) desc
$$;

-- ---------- 2. лента «Для Вас»: устойчива к датам, не больше 50 за раз ----------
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

-- ---------- 5. прочтения — только в своих чатах ----------
drop policy if exists "reads update" on public.chat_reads;
create policy "reads update" on public.chat_reads for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b)));

-- ---------- 6. права на таблицы: только то, что нужно сайту ----------
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;

-- профиль: менять можно только имя, юзернейм и «о себе» (не дату и не цвет)
revoke insert, update, delete on public.profiles from authenticated;
grant update (name, username, bio) on public.profiles to authenticated;

-- изменять публикации, комментарии, сообщения, лайки и подписки нельзя — только создавать и удалять
revoke update on public.posts, public.comments, public.messages, public.likes, public.follows from authenticated;
-- чаты создаёт только open_chat
revoke insert, update, delete on public.chats from authenticated;

-- ---------- 7. функции: только для вошедших ----------
revoke execute on function public.open_chat(uuid)              from public, anon;
revoke execute on function public.recommended_feed(int, int)   from public, anon;
revoke execute on function public.my_chats()                   from public, anon;
grant  execute on function public.open_chat(uuid)              to authenticated;
grant  execute on function public.recommended_feed(int, int)   to authenticated;
grant  execute on function public.my_chats()                   to authenticated;

-- служебные функции триггеров напрямую не вызываются
revoke execute on function public.handle_new_user()  from public, anon, authenticated;
revoke execute on function public.touch_chat()       from public, anon, authenticated;
revoke execute on function public.stamp_created_at() from public, anon, authenticated;
revoke execute on function public.clamp_read_at()    from public, anon, authenticated;
revoke execute on function public.rate_limit()       from public, anon, authenticated;

-- новые таблицы и функции тоже не будут открыты анониму
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- PostgREST перечитывает схему
notify pgrst, 'reload schema';
