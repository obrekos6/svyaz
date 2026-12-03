-- =====================================================================
-- связь: прочитанность чатов (галочки ✓✓, счётчики непрочитанных)
-- и удаление своих сообщений. Можно запускать повторно.
-- =====================================================================

create table if not exists public.chat_reads (
  chat_id  bigint not null references public.chats(id) on delete cascade,
  user_id  uuid   not null references public.profiles(id) on delete cascade,
  read_at  timestamptz not null default now(),
  primary key (chat_id, user_id)
);

alter table public.chat_reads enable row level security;

drop policy if exists "reads read"   on public.chat_reads;
drop policy if exists "reads insert" on public.chat_reads;
drop policy if exists "reads update" on public.chat_reads;
create policy "reads read" on public.chat_reads for select to authenticated
  using (exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b)));
create policy "reads insert" on public.chat_reads for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.user_a, c.user_b)));
create policy "reads update" on public.chat_reads for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- удалять можно только свои сообщения
drop policy if exists "messages delete" on public.messages;
create policy "messages delete" on public.messages for delete to authenticated
  using (sender_id = auth.uid());

grant select, insert, update, delete on public.chat_reads to authenticated;
revoke all on public.chat_reads from anon;

-- список моих чатов: собеседник, последнее сообщение, непрочитанные, когда собеседник прочитал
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
         and x.created_at > coalesce((select r.read_at from public.chat_reads r
                                      where r.chat_id = c.id and r.user_id = auth.uid()), 'epoch'))::int,
    (select r.read_at from public.chat_reads r where r.chat_id = c.id and r.user_id <> auth.uid())
  from public.chats c
  left join lateral (
    select body, sender_id, created_at from public.messages
    where chat_id = c.id order by created_at desc limit 1
  ) m on true
  where auth.uid() in (c.user_a, c.user_b)
  order by coalesce(m.created_at, c.last_at) desc
$$;
grant execute on function public.my_chats() to authenticated;
revoke execute on function public.my_chats() from anon;

-- realtime: прочтения (галочки обновляются сразу) и удаления сообщений
do $$ begin
  alter publication supabase_realtime add table public.chat_reads;
exception when duplicate_object then null; end $$;
alter table public.messages replica identity full;
