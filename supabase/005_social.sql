-- =====================================================================
-- связь: ответы в комментариях, репосты, блокировка, ответы/пересылка/удаление в ЛС.
-- Запускать после 004_admin.sql. Скрипт можно запускать повторно.
-- =====================================================================

-- ---------- ответы в комментариях (один уровень, как в Instagram) ----------
alter table public.comments add column if not exists parent_id bigint references public.comments(id) on delete cascade;
create index if not exists comments_parent_idx on public.comments (parent_id);

-- ответ — только к комментарию этой же публикации; ответ на ответ попадает в ту же ветку
create or replace function public.comment_parent()
returns trigger language plpgsql security definer set search_path = public as $$
declare par public.comments;
begin
  if new.parent_id is null then return new; end if;
  select * into par from public.comments where id = new.parent_id;
  if par.id is null or par.post_id <> new.post_id then
    new.parent_id := null;
  elsif par.parent_id is not null then
    new.parent_id := par.parent_id;
  end if;
  return new;
end $$;
drop trigger if exists c_comment_parent on public.comments;
create trigger c_comment_parent before insert on public.comments
  for each row execute function public.comment_parent();
revoke execute on function public.comment_parent() from public, anon, authenticated;

-- удалить комментарий может его автор, автор публикации и админ
drop policy if exists "comments delete" on public.comments;
create policy "comments delete" on public.comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- ---------- репосты (как в TikTok): публичные, свою публикацию репостнуть нельзя ----------
create table if not exists public.reposts (
  user_id    uuid   not null references public.profiles(id) on delete cascade,
  post_id    bigint not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists reposts_post_idx on public.reposts (post_id);
create index if not exists reposts_user_idx on public.reposts (user_id, created_at);
alter table public.reposts enable row level security;
drop policy if exists "reposts read" on public.reposts;
create policy "reposts read" on public.reposts for select to authenticated using (true);
drop policy if exists "reposts insert" on public.reposts;
create policy "reposts insert" on public.reposts for insert to authenticated
  with check (user_id = auth.uid()
    and not exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
drop policy if exists "reposts delete" on public.reposts;
create policy "reposts delete" on public.reposts for delete to authenticated using (user_id = auth.uid());
revoke all on public.reposts from anon, authenticated;
grant select, insert, delete on public.reposts to authenticated;

drop trigger if exists a_stamp_created_at on public.reposts;
create trigger a_stamp_created_at before insert on public.reposts
  for each row execute function public.stamp_created_at();
drop trigger if exists b_rate_limit on public.reposts;
create trigger b_rate_limit before insert on public.reposts
  for each row execute function public.rate_limit('user_id', '30', '300');

-- лента: счётчик репостов и «я репостнул» (новые колонки — в конце)
create or replace view public.post_feed with (security_invoker = true) as
select
  p.id, p.body, p.created_at, p.author_id,
  pr.username, pr.name, pr.color,
  (select count(*) from public.likes l where l.post_id = p.id)::int     as likes,
  (select count(*) from public.comments c where c.post_id = p.id)::int  as comments,
  exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked,
  pr.verified,
  (select count(*) from public.reposts r where r.post_id = p.id)::int   as reposts,
  exists (select 1 from public.reposts r where r.post_id = p.id and r.user_id = auth.uid()) as reposted
from public.posts p
join public.profiles pr on pr.id = p.author_id;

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

-- репосты человека — вкладка «Репосты» в профиле, свежие сверху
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

-- ---------- блокировка: заблокированный не может писать (и сам заблокировавший — пока не разблокирует) ----------
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocker_idx on public.blocks (blocker_id, created_at);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);
alter table public.blocks enable row level security;
-- список своих блокировок видит только сам человек
drop policy if exists "blocks read" on public.blocks;
create policy "blocks read" on public.blocks for select to authenticated using (blocker_id = auth.uid());
drop policy if exists "blocks insert" on public.blocks;
create policy "blocks insert" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists "blocks delete" on public.blocks;
create policy "blocks delete" on public.blocks for delete to authenticated using (blocker_id = auth.uid());
revoke all on public.blocks from anon, authenticated;
grant select, insert, delete on public.blocks to authenticated;

drop trigger if exists a_stamp_created_at on public.blocks;
create trigger a_stamp_created_at before insert on public.blocks
  for each row execute function public.stamp_created_at();
drop trigger if exists b_rate_limit on public.blocks;
create trigger b_rate_limit before insert on public.blocks
  for each row execute function public.rate_limit('blocker_id', '30', '300');

-- ---------- сообщения: ответ, пересылка, «удалить у себя» ----------
-- reply_to без внешнего ключа: если оригинал удалят, в цитате будет «Сообщение удалено»
alter table public.messages add column if not exists reply_to bigint;
alter table public.messages add column if not exists fwd_of   bigint;
alter table public.messages add column if not exists fwd_from uuid references public.profiles(id) on delete set null;

create or replace function public.message_extra()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  other uuid;
  src   public.messages;
begin
  -- блокировка в любую сторону — писать нельзя
  select case when c.user_a = new.sender_id then c.user_b else c.user_a end into other
    from public.chats c where c.id = new.chat_id;
  if exists (select 1 from public.blocks b
             where (b.blocker_id = other and b.blocked_id = new.sender_id)
                or (b.blocker_id = new.sender_id and b.blocked_id = other)) then
    raise exception 'Нельзя написать этому пользователю' using errcode = 'PT403';
  end if;
  -- ответ — только на сообщение из этой же переписки
  if new.reply_to is not null
     and not exists (select 1 from public.messages m where m.id = new.reply_to and m.chat_id = new.chat_id) then
    new.reply_to := null;
  end if;
  -- пересылка: текст и автора берёт база из оригинала — подделать «Переслано от» нельзя
  new.fwd_from := null;
  if new.fwd_of is not null then
    select m.* into src from public.messages m
      join public.chats c on c.id = m.chat_id
      where m.id = new.fwd_of and new.sender_id in (c.user_a, c.user_b);
    if src.id is null then
      raise exception 'Сообщение для пересылки не найдено' using errcode = 'PT404';
    end if;
    new.body     := src.body;
    new.fwd_from := coalesce(src.fwd_from, src.sender_id);
    new.reply_to := null;
  end if;
  return new;
end $$;
drop trigger if exists c_message_extra on public.messages;
create trigger c_message_extra before insert on public.messages
  for each row execute function public.message_extra();
revoke execute on function public.message_extra() from public, anon, authenticated;

-- «удалить у себя»: сообщение пропадает только у этого человека
create table if not exists public.message_hides (
  user_id    uuid   not null references public.profiles(id) on delete cascade,
  message_id bigint not null references public.messages(id) on delete cascade,
  primary key (user_id, message_id)
);
alter table public.message_hides enable row level security;
drop policy if exists "hides read" on public.message_hides;
create policy "hides read" on public.message_hides for select to authenticated using (user_id = auth.uid());
drop policy if exists "hides insert" on public.message_hides;
create policy "hides insert" on public.message_hides for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.messages m join public.chats c on c.id = m.chat_id
                where m.id = message_id and auth.uid() in (c.user_a, c.user_b)));
revoke all on public.message_hides from anon, authenticated;
grant select, insert on public.message_hides to authenticated;

-- скрытые у себя сообщения база просто не отдаёт (и в списке чатов, и в счётчике непрочитанных)
drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b))
         and not exists (select 1 from public.message_hides h
                         where h.message_id = messages.id and h.user_id = auth.uid()));

notify pgrst, 'reload schema';
