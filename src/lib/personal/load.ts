import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, billDate, daysBetween, easternDate, label, monthKey, nextOccurrence, startOfDayIso } from "./dates";

export type Habit = { id: string; name: string; part_of_day: "morning" | "any" | "night" };

/** "from yesterday", "from Mon" or "from Nov 24" for an item that rolled over. */
function carriedLabel(createdDate: string, today: string): string {
  if (createdDate >= today) return "";
  if (createdDate === addDays(today, -1)) return "from yesterday";
  if (createdDate > addDays(today, -7)) return `from ${label.weekday(createdDate)}`;
  return `from ${label.short(createdDate)}`;
}

/** The big list: everything still open, plus what was checked off today. */
export async function loadTodos(supabase: SupabaseClient, ownerId: string, today: string) {
  const { data } = await supabase
    .from("personal_todos")
    .select("id, item, is_done, created_at")
    .eq("owner_id", ownerId)
    .or(`is_done.eq.false,done_at.gte.${startOfDayIso(today)}`)
    .order("created_at", { ascending: true });
  return (data ?? []).map((t) => ({
    id: t.id as string,
    item: t.item as string,
    is_done: t.is_done as boolean,
    carried: t.is_done ? "" : carriedLabel(easternDate(t.created_at), today),
  }));
}

const PART_ORDER = { morning: 0, any: 1, night: 2 } as const;

export async function loadHabits(supabase: SupabaseClient, ownerId: string, from: string, to: string) {
  const [{ data: habits }, { data: checks }] = await Promise.all([
    supabase.from("personal_habits").select("id, name, part_of_day, sort, created_at").eq("owner_id", ownerId),
    supabase.from("personal_habit_checks").select("habit_id, day").eq("owner_id", ownerId).gte("day", from).lte("day", to),
  ]);
  const list = ((habits ?? []) as (Habit & { sort: number; created_at: string })[]).sort(
    (a, b) => PART_ORDER[a.part_of_day] - PART_ORDER[b.part_of_day] || a.sort - b.sort || a.created_at.localeCompare(b.created_at)
  );
  const done = new Set((checks ?? []).map((c) => `${c.habit_id}|${c.day}`));
  return { habits: list as Habit[], done };
}

/** Days in a row a habit was done, counting back from today (or yesterday, if today isn't done yet). */
export function streak(done: Set<string>, habitId: string, today: string): number {
  let d = done.has(`${habitId}|${today}`) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(`${habitId}|${d}`)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export async function loadMoneyMonth(supabase: SupabaseClient, ownerId: string, month: string) {
  const [{ data: settings }, { data: entries }, { data: bills }, { data: paid }] = await Promise.all([
    supabase.from("personal_settings").select("monthly_budget").eq("owner_id", ownerId).maybeSingle(),
    supabase
      .from("personal_money")
      .select("id, day, kind, amount, label, created_at")
      .eq("owner_id", ownerId)
      .gte("day", `${month}-01`)
      .lte("day", `${month}-31`)
      .order("day", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("personal_bills").select("id, name, amount, due_day").eq("owner_id", ownerId).order("due_day"),
    supabase.from("personal_bill_paid").select("bill_id").eq("owner_id", ownerId).eq("month", month),
  ]);
  const spent = (entries ?? []).filter((e) => e.kind === "spent").reduce((s, e) => s + Number(e.amount), 0);
  const moneyIn = (entries ?? []).filter((e) => e.kind === "in").reduce((s, e) => s + Number(e.amount), 0);
  const budget = settings?.monthly_budget != null ? Number(settings.monthly_budget) : null;
  const paidIds = new Set((paid ?? []).map((p) => p.bill_id as string));
  const billRows = (bills ?? []).map((b) => ({
    id: b.id as string,
    name: b.name as string,
    amount: b.amount != null ? Number(b.amount) : null,
    due_day: b.due_day as number,
    date: billDate(month, b.due_day),
    paid: paidIds.has(b.id),
  }));
  return { budget, spent, moneyIn, entries: entries ?? [], bills: billRows };
}

export type ComingUp = { id: string; title: string; day: string; days: number; note: string | null; yearly: boolean };

export async function loadComingUp(supabase: SupabaseClient, ownerId: string, today: string, withinDays: number | null) {
  const { data } = await supabase.from("personal_dates").select("id, title, day, yearly, note").eq("owner_id", ownerId);
  const rows: ComingUp[] = [];
  for (const d of data ?? []) {
    const day = nextOccurrence(d.day, d.yearly, today);
    const days = daysBetween(today, day);
    if (days < 0 && !d.yearly) continue;
    if (withinDays !== null && days > withinDays) continue;
    rows.push({ id: d.id, title: d.title, day, days, note: d.note, yearly: d.yearly });
  }
  return rows.sort((a, b) => a.days - b.days);
}

export function monthOf(day: string) {
  return monthKey(day);
}
