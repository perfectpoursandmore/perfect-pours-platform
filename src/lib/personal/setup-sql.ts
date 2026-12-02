// Same as supabase/migrations/0028_personal_planner.sql. Shown on the
// Personal pages until it has been run once in Supabase.
export const PERSONAL_SETUP_SQL = `-- Faith's personal planner (Personal Dashboard). Everything here is private
-- to the login that wrote it: each table has owner_id, and the one rule on
-- each table only lets that same login (and only an admin login) see or
-- change its rows. Staff never can.
--
-- Safe to run more than once.

create or replace function public.personal_owner_ok(owner uuid)
returns boolean language sql stable as $$
  select owner = auth.uid() and public.is_admin()
$$;

-- One big running to-do list. Unchecked items simply carry over; checked
-- ones stay crossed out for the day they were finished (done_at), then drop off.
create table if not exists public.personal_todos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item text not null,
  is_done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

-- Things on the schedule: appointments, plans. Time is optional.
create table if not exists public.personal_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  start_time time,
  title text not null,
  created_at timestamptz not null default now()
);

-- Habits (also morning/night routine, workouts, water) and the days they were done.
create table if not exists public.personal_habits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  part_of_day text not null default 'any' check (part_of_day in ('morning', 'any', 'night')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.personal_habit_checks (
  habit_id uuid not null references public.personal_habits (id) on delete cascade,
  day date not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (habit_id, day)
);

-- Cleaning and home jobs that repeat every N days/weeks/months.
create table if not exists public.personal_chores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  every_n int not null default 1 check (every_n > 0),
  unit text not null default 'week' check (unit in ('day', 'week', 'month')),
  next_due date not null default current_date,
  last_done date,
  created_at timestamptz not null default now()
);

-- Coming up: birthdays (repeat every year) and one-off due dates.
create table if not exists public.personal_dates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  day date not null,
  yearly boolean not null default false,
  note text,
  created_at timestamptz not null default now()
);

-- Bills (due on the same day each month) and money in / spent.
create table if not exists public.personal_bills (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  amount numeric(10, 2),
  due_day int not null check (due_day between 1 and 31),
  created_at timestamptz not null default now()
);
create table if not exists public.personal_bill_paid (
  bill_id uuid not null references public.personal_bills (id) on delete cascade,
  month text not null, -- 'YYYY-MM'
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (bill_id, month)
);
create table if not exists public.personal_money (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default current_date,
  kind text not null default 'spent' check (kind in ('spent', 'in')),
  amount numeric(10, 2) not null,
  label text,
  created_at timestamptz not null default now()
);

-- Each month's focus line and goals.
create table if not exists public.personal_months (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month text not null, -- 'YYYY-MM'
  focus text,
  primary key (owner_id, month)
);
create table if not exists public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month text not null,
  item text not null,
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Brain dump and notes.
create table if not exists public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Small per-person settings: monthly spending budget, show work events.
create table if not exists public.personal_settings (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  monthly_budget numeric(10, 2),
  show_work boolean not null default true
);

do $$
declare t text;
begin
  foreach t in array array[
    'personal_todos', 'personal_plans', 'personal_habits', 'personal_habit_checks',
    'personal_chores', 'personal_dates', 'personal_bills', 'personal_bill_paid',
    'personal_money', 'personal_months', 'personal_goals', 'personal_notes', 'personal_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner only" on public.%I', t);
    execute format(
      'create policy "owner only" on public.%I for all using (public.personal_owner_ok(owner_id)) with check (public.personal_owner_ok(owner_id))',
      t
    );
  end loop;
end $$;
`;
