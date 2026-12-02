import { addDays, todayDateString, zonedTimeToIso } from "@/lib/calendar-dates";

/** Same SQL as supabase/migrations/0028_personal_todos.sql, shown on the page until it's been run. */
export const PERSONAL_SETUP_SQL = `create table if not exists public.personal_todos (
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
  with check (owner_id = auth.uid() and public.is_admin());`;

/** Midnight this morning (Eastern), as an ISO instant. Checked items finished before this have dropped off. */
export function startOfTodayIso(): string {
  return zonedTimeToIso(todayDateString(), "00:00")!;
}

/** "YYYY-MM-DD" of yesterday, Eastern. */
export function yesterdayDateString(): string {
  return addDays(todayDateString(), -1);
}
