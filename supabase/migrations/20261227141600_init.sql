-- Applied by the Supabase GitHub integration, or paste into the SQL Editor. Run once.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  level text not null default 'B1' check (level in ('A2','B1','B2','C1','C2')),
  daily_goal_minutes int not null default 10 check (daily_goal_minutes between 1 and 120),
  learning_goal text not null default '' check (char_length(learning_goal) <= 300),
  created_at timestamptz not null default now()
);
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  level text not null,
  title text not null default 'Free Talk',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  speaking_seconds int not null default 0 check (speaking_seconds between 0 and 7200),
  notes text not null default '' check (char_length(notes) <= 4000),
  feedback jsonb
);
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 4000),
  created_at timestamptz not null default now()
);
create table public.usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  kind text not null,
  count int not null default 0,
  primary key (user_id, day, kind)
);
create index on public.conversations (user_id, started_at desc);
create index on public.messages (conversation_id, id);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.usage enable row level security; -- no policies: only consume_quota() writes

create policy own_profile on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy own_conversations on public.conversations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_messages on public.messages for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.conversations c where c.id = conversation_id and c.user_id = auth.uid()));

-- Signed-in students may use these tables (the policies above limit them to their own rows).
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, delete on public.messages to authenticated;
revoke all on public.usage from anon, authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 60));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Adds one use for today and says whether the caller is still within the limit.
create function public.consume_quota(p_kind text, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  insert into public.usage as u (user_id, day, kind, count)
  values (auth.uid(), (now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = u.count + 1
  returning u.count into n;
  return n <= p_limit;
end $$;
revoke execute on function public.consume_quota(text, int) from public, anon;
grant execute on function public.consume_quota(text, int) to authenticated;
-- End of initial schema.
