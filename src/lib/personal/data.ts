import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, billDate, easternDate, monthKey, nextOccurrence, startOfDayIso, TZ } from "./dates";

// Everything that lands on a day, gathered for the Today, Week and Month
// pages: her own plans, Perfect Pours events and client calls (marked as
// work), bills due, birthdays / due dates, and home jobs due.

export type DayThing = {
  kind: "plan" | "work" | "call" | "bill" | "date" | "chore";
  id: string;
  day: string;
  /** "HH:MM" when there's a time, for sorting and display. */
  time: string | null;
  title: string;
  sub?: string;
  href?: string;
};

function hhmm(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export async function loadDays(supabase: SupabaseClient, ownerId: string, from: string, to: string): Promise<DayThing[]> {
  const months = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) months.add(monthKey(d));

  const [plans, events, calls, bills, dates, chores] = await Promise.all([
    supabase.from("personal_plans").select("id, day, start_time, title").eq("owner_id", ownerId).gte("day", from).lte("day", to),
    supabase
      .from("events")
      .select("id, name, event_date, staff_arrival_time, guest_arrival_time")
      .eq("status", "booked")
      .gte("event_date", from)
      .lte("event_date", to),
    supabase
      .from("leads")
      .select("id, first_name, last_name, consultation_at, event_id")
      .gte("consultation_at", startOfDayIso(from))
      .lt("consultation_at", startOfDayIso(addDays(to, 1))),
    supabase.from("personal_bills").select("id, name, amount, due_day").eq("owner_id", ownerId),
    supabase.from("personal_dates").select("id, title, day, yearly, note").eq("owner_id", ownerId),
    supabase.from("personal_chores").select("id, name, next_due").eq("owner_id", ownerId).lte("next_due", to),
  ]);

  const out: DayThing[] = [];
  for (const p of plans.data ?? []) {
    out.push({ kind: "plan", id: p.id, day: p.day, time: p.start_time ? String(p.start_time).slice(0, 5) : null, title: p.title });
  }
  for (const e of events.data ?? []) {
    const t = e.staff_arrival_time ?? e.guest_arrival_time;
    out.push({ kind: "work", id: e.id, day: e.event_date, time: t ? hhmm(t) : null, title: e.name, sub: "Perfect Pours", href: `/admin/events/${e.id}` });
  }
  for (const c of calls.data ?? []) {
    if (!c.consultation_at) continue;
    out.push({
      kind: "call",
      id: c.id,
      day: easternDate(c.consultation_at),
      time: hhmm(c.consultation_at),
      title: `Call: ${`${c.first_name ?? ""} ${c.last_name ?? ""}`.trim()}`,
      sub: "Perfect Pours",
      href: c.event_id ? `/admin/events/${c.event_id}/booking` : `/admin/leads/${c.id}`,
    });
  }
  for (const b of bills.data ?? []) {
    for (const m of Array.from(months)) {
      const day = billDate(m, b.due_day);
      if (day >= from && day <= to) {
        out.push({ kind: "bill", id: b.id, day, time: null, title: b.name, sub: b.amount != null ? `$${Number(b.amount)}` : undefined });
      }
    }
  }
  for (const d of dates.data ?? []) {
    const occ = nextOccurrence(d.day, d.yearly, from);
    if (occ >= from && occ <= to) out.push({ kind: "date", id: d.id, day: occ, time: null, title: d.title, sub: d.note ?? undefined });
  }
  for (const c of chores.data ?? []) {
    // Overdue jobs show on the first day of the range so they don't vanish.
    const overdue = c.next_due < from;
    out.push({ kind: "chore", id: c.id, day: overdue ? from : c.next_due, time: null, title: c.name, sub: overdue ? "overdue" : undefined });
  }

  const order: Record<DayThing["kind"], number> = { date: 0, bill: 1, chore: 2, plan: 3, work: 3, call: 3 };
  return out.sort((a, b) =>
    a.day !== b.day ? (a.day < b.day ? -1 : 1) : order[a.kind] - order[b.kind] || (a.time ?? "99").localeCompare(b.time ?? "99")
  );
}
