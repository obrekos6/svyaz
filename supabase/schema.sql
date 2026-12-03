-- =====================================================================
-- связь: схема базы (Supabase / Postgres)
-- Запускать целиком в SQL Editor. Скрипт можно запускать повторно.
-- =====================================================================

-- ---------- профили ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  name        text check (char_length(name) between 1 and 48),
  bio         text not null default '' check (char_length(bio) <= 160),
  color       smallint not null default floor(random() * 8)::smallint,
  created_at  timestamptz not null default now()
);

-- профиль создаётся сам при первом входе
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- для тех, кто вошёл до появления триггера
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- ---------- посты ----------
create table if not exists public.posts (
  id          bigint generated always as identity primary key,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

create table if not exists public.likes (
  post_id     bigint not null references public.posts(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id          bigint generated always as identity primary key,
  post_id     bigint not null references public.posts(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

-- ---------- подписки ----------
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- ---------- чаты (личные, на двоих) ----------
create table if not exists public.chats (
  id          bigint generated always as identity primary key,
  user_a      uuid not null references public.profiles(id) on delete cascade,
  user_b      uuid not null references public.profiles(id) on delete cascade,
  last_at     timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);

create table if not exists public.messages (
  id          bigint generated always as identity primary key,
  chat_id     bigint not null references public.chats(id) on delete cascade,
  sender_id   uuid not null references public.profiles(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index if not exists messages_chat_idx on public.messages (chat_id, created_at);

-- последний момент активности чата — для сортировки списка
create or replace function public.touch_chat()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.chats set last_at = new.created_at where id = new.chat_id;
  return new;
end $$;

drop trigger if exists on_message_insert on public.messages;
create trigger on_message_insert after insert on public.messages
  for each row execute function public.touch_chat();

-- найти или создать чат с человеком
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
  insert into public.chats (user_a, user_b) values (a, b) on conflict (user_a, user_b) do nothing;
  select id into cid from public.chats where user_a = a and user_b = b;
  return cid;
end $$;

-- ---------- лента ----------
-- посты с автором, счётчиками и «лайкнул ли я»
create or replace view public.post_feed with (security_invoker = true) as
select
  p.id, p.body, p.created_at, p.author_id,
  pr.username, pr.name, pr.color,
  (select count(*) from public.likes l where l.post_id = p.id)::int     as likes,
  (select count(*) from public.comments c where c.post_id = p.id)::int  as comments,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked
from public.posts p
join public.profiles pr on pr.id = p.author_id;

-- рекомендации: свежие и популярные выше, свои и от подписок — с бонусом
create or replace function public.recommended_feed(p_limit int default 30, p_offset int default 0)
returns setof public.post_feed language sql stable security invoker set search_path = public as $$
  select f.* from public.post_feed f
  order by
    (f.likes * 2 + f.comments * 3 + 1
      + case when exists (select 1 from public.follows fo
                          where fo.follower_id = auth.uid() and fo.following_id = f.author_id)
             then 5 else 0 end)
    / power(extract(epoch from (now() - f.created_at)) / 3600 + 2, 1.5) desc,
    f.created_at desc
  limit p_limit offset p_offset
$$;

-- ---------- защита строк (RLS) ----------
alter table public.profiles enable row level security;
alter table public.posts    enable row level security;
alter table public.likes    enable row level security;
alter table public.comments enable row level security;
alter table public.follows  enable row level security;
alter table public.chats    enable row level security;
alter table public.messages enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select to authenticated using (true);
create policy "profiles update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "posts read"   on public.posts;
drop policy if exists "posts insert" on public.posts;
drop policy if exists "posts delete" on public.posts;
create policy "posts read"   on public.posts for select to authenticated using (true);
create policy "posts insert" on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy "posts delete" on public.posts for delete to authenticated using (author_id = auth.uid());

drop policy if exists "likes read"   on public.likes;
drop policy if exists "likes insert" on public.likes;
drop policy if exists "likes delete" on public.likes;
create policy "likes read"   on public.likes for select to authenticated using (true);
create policy "likes insert" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "likes delete" on public.likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "comments read"   on public.comments;
drop policy if exists "comments insert" on public.comments;
drop policy if exists "comments delete" on public.comments;
create policy "comments read"   on public.comments for select to authenticated using (true);
create policy "comments insert" on public.comments for insert to authenticated with check (author_id = auth.uid());
create policy "comments delete" on public.comments for delete to authenticated using (author_id = auth.uid());

drop policy if exists "follows read"   on public.follows;
drop policy if exists "follows insert" on public.follows;
drop policy if exists "follows delete" on public.follows;
create policy "follows read"   on public.follows for select to authenticated using (true);
create policy "follows insert" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "follows delete" on public.follows for delete to authenticated using (follower_id = auth.uid());

-- чаты и сообщения видят только участники
drop policy if exists "chats read" on public.chats;
create policy "chats read" on public.chats for select to authenticated
  using (auth.uid() in (user_a, user_b));

drop policy if exists "messages read"   on public.messages;
drop policy if exists "messages insert" on public.messages;
create policy "messages read" on public.messages for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b)));
create policy "messages insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid()
    and exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b)));

-- анониму ничего не отдаём
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.open_chat(uuid) to authenticated;
grant execute on function public.recommended_feed(int, int) to authenticated;
revoke execute on function public.open_chat(uuid) from anon;
revoke execute on function public.recommended_feed(int, int) from anon;

-- ---------- realtime для сообщений ----------
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
