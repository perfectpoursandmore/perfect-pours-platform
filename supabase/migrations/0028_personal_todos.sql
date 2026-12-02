-- Faith's Personal Dashboard: her own running to-do list for home and
-- life, separate from the business "To do" on the Today screen.
--
-- Private to the person who wrote it: each row belongs to one login
-- (owner_id) and only that login can see or change it. Staff never can,
-- and neither could a second admin login if one is ever added.
--
-- Day-to-day: anything not checked off simply stays and shows up again the
-- next day. Checked items stay crossed out for the rest of that day, then
-- drop off (done_at says which day they were finished).
create table if not exists public.personal_todos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item text not null,
  is_done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists personal_todos_owner_idx on public.personal_todos (owner_id, created_at);

alter table public.personal_todos enable row level security;

drop policy if exists "personal_todos: owner only" on public.personal_todos;
create policy "personal_todos: owner only"
  on public.personal_todos for all
  using (owner_id = auth.uid() and public.is_admin())
  with check (owner_id = auth.uid() and public.is_admin());
