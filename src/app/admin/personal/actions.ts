"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { nextDue, todayDateString } from "@/lib/personal/dates";

// ---------------------------------------------------------------------
// Personal planner. Every action checks the login, and every query is
// limited to that login's own rows (owner_id). The database rule from
// migration 0028 enforces the same thing again, so staff can never see it.
// ---------------------------------------------------------------------

async function owner() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  return { user, supabase: createClient() };
}

function done() {
  revalidatePath("/admin/personal", "layout");
}

const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isMonth = (s: string) => /^\d{4}-\d{2}$/.test(s);
const num = (s: string) => {
  const n = Number(s.replace(/[$,\s]/g, ""));
  return s && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};

/** Loose times: "3" = 3 PM, "9am", "9:30", "14:00". Same idea as Quick Add. */
function parseTime(raw: string): string | null {
  const s = raw.toLowerCase().replace(/\s+/g, "");
  if (!s) return null;
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm|a|p)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const ap = m[3];
  if (h > 23 || min > 59) return null;
  if (ap?.startsWith("p") && h < 12) h += 12;
  else if (ap?.startsWith("a") && h === 12) h = 0;
  else if (!ap && h >= 1 && h <= 6) h += 12; // "3" means 3 PM
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// ---------- The one big list ----------

export async function addPersonalTodo(text: string): Promise<{ id: string } | null> {
  const { user, supabase } = await owner();
  const item = String(text ?? "").trim().slice(0, 500);
  if (!item) return null;
  const { data } = await supabase.from("personal_todos").insert({ owner_id: user.id, item }).select("id").single();
  done();
  return data ?? null;
}

export async function setPersonalTodoDone(id: string, isDone: boolean) {
  const { user, supabase } = await owner();
  await supabase
    .from("personal_todos")
    .update({ is_done: isDone, done_at: isDone ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("owner_id", user.id);
  done();
}

export async function editPersonalTodo(id: string, text: string) {
  const { user, supabase } = await owner();
  const item = String(text ?? "").trim().slice(0, 500);
  if (!item) return;
  await supabase.from("personal_todos").update({ item }).eq("id", id).eq("owner_id", user.id);
  done();
}

export async function deletePersonalTodo(id: string) {
  const { user, supabase } = await owner();
  await supabase.from("personal_todos").delete().eq("id", id).eq("owner_id", user.id);
  done();
}

// ---------- Schedule ----------

export async function addPlan(fd: FormData) {
  const { user, supabase } = await owner();
  let title = str(fd, "title");
  let start_time = parseTime(str(fd, "time", 10));
  const day = str(fd, "day");
  // No time box (week view)? A time typed first counts: "3 dentist", "9:30am call mom".
  if (!fd.has("time")) {
    const m = title.match(/^(\d{1,2}(?::\d{2})?\s*(?:am|pm|a|p)?)\s+(.+)$/i);
    const t = m ? parseTime(m[1]) : null;
    if (m && t) {
      start_time = t;
      title = m[2].trim();
    }
  }
  if (!title || !isDay(day)) return;
  await supabase.from("personal_plans").insert({ owner_id: user.id, day, title, start_time });
  done();
}

export async function deletePlan(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_plans").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

// ---------- Habits ----------

export async function addHabit(fd: FormData) {
  const { user, supabase } = await owner();
  const name = str(fd, "name", 120);
  const part = str(fd, "part");
  if (!name) return;
  await supabase
    .from("personal_habits")
    .insert({ owner_id: user.id, name, part_of_day: ["morning", "night"].includes(part) ? part : "any" });
  done();
}

export async function deleteHabit(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_habits").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function toggleHabit(fd: FormData) {
  const { user, supabase } = await owner();
  const habit_id = str(fd, "id");
  const day = str(fd, "day") || todayDateString();
  if (!isDay(day)) return;
  if (fd.get("on") === "1") {
    await supabase.from("personal_habit_checks").upsert({ owner_id: user.id, habit_id, day });
  } else {
    await supabase.from("personal_habit_checks").delete().eq("habit_id", habit_id).eq("day", day).eq("owner_id", user.id);
  }
  done();
}

// ---------- Home jobs that repeat ----------

export async function addChore(fd: FormData) {
  const { user, supabase } = await owner();
  const name = str(fd, "name", 120);
  const every_n = Math.max(1, Math.min(365, Number(str(fd, "every")) || 1));
  const unit = ["day", "week", "month"].includes(str(fd, "unit")) ? str(fd, "unit") : "week";
  const start = str(fd, "start");
  if (!name) return;
  await supabase
    .from("personal_chores")
    .insert({ owner_id: user.id, name, every_n, unit, next_due: isDay(start) ? start : todayDateString() });
  done();
}

export async function choreDone(fd: FormData) {
  const { user, supabase } = await owner();
  const { data: c } = await supabase.from("personal_chores").select("every_n, unit").eq("id", str(fd, "id")).eq("owner_id", user.id).single();
  if (!c) return;
  const today = todayDateString();
  await supabase
    .from("personal_chores")
    .update({ last_done: today, next_due: nextDue(today, c.every_n, c.unit) })
    .eq("id", str(fd, "id"))
    .eq("owner_id", user.id);
  done();
}

/** "Not today": push it to tomorrow without counting it as done. */
export async function choreSnooze(fd: FormData) {
  const { user, supabase } = await owner();
  const tomorrow = nextDue(todayDateString(), 1, "day");
  await supabase.from("personal_chores").update({ next_due: tomorrow }).eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function deleteChore(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_chores").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

// ---------- Coming up ----------

export async function addDate(fd: FormData) {
  const { user, supabase } = await owner();
  const title = str(fd, "title", 120);
  const day = str(fd, "day");
  if (!title || !isDay(day)) return;
  await supabase
    .from("personal_dates")
    .insert({ owner_id: user.id, title, day, yearly: fd.get("yearly") === "on", note: str(fd, "note", 200) || null });
  done();
}

export async function deleteDate(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_dates").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

// ---------- Money ----------

export async function addBill(fd: FormData) {
  const { user, supabase } = await owner();
  const name = str(fd, "name", 120);
  const due_day = Number(str(fd, "due_day"));
  if (!name || !(due_day >= 1 && due_day <= 31)) return;
  await supabase.from("personal_bills").insert({ owner_id: user.id, name, due_day, amount: num(str(fd, "amount", 20)) });
  done();
}

export async function deleteBill(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_bills").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function toggleBillPaid(fd: FormData) {
  const { user, supabase } = await owner();
  const bill_id = str(fd, "id");
  const month = str(fd, "month");
  if (!isMonth(month)) return;
  if (fd.get("on") === "1") await supabase.from("personal_bill_paid").upsert({ owner_id: user.id, bill_id, month });
  else await supabase.from("personal_bill_paid").delete().eq("bill_id", bill_id).eq("month", month).eq("owner_id", user.id);
  done();
}

export async function addMoney(fd: FormData) {
  const { user, supabase } = await owner();
  const amount = num(str(fd, "amount", 20));
  if (!amount || amount <= 0) return;
  await supabase.from("personal_money").insert({
    owner_id: user.id,
    amount,
    kind: str(fd, "kind") === "in" ? "in" : "spent",
    label: str(fd, "label", 120) || null,
    day: todayDateString(),
  });
  done();
}

export async function deleteMoney(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_money").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function setBudget(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_settings").upsert({ owner_id: user.id, monthly_budget: num(str(fd, "budget", 20)) });
  done();
}

// ---------- Month focus + goals ----------

export async function setFocus(fd: FormData) {
  const { user, supabase } = await owner();
  const month = str(fd, "month");
  if (!isMonth(month)) return;
  await supabase.from("personal_months").upsert({ owner_id: user.id, month, focus: str(fd, "focus", 200) || null });
  done();
}

export async function addGoal(fd: FormData) {
  const { user, supabase } = await owner();
  const month = str(fd, "month");
  const item = str(fd, "item", 200);
  if (!isMonth(month) || !item) return;
  await supabase.from("personal_goals").insert({ owner_id: user.id, month, item });
  done();
}

export async function toggleGoal(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_goals").update({ is_done: fd.get("on") === "1" }).eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function deleteGoal(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_goals").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

// ---------- Brain dump + notes ----------

export async function addNote(fd: FormData) {
  const { user, supabase } = await owner();
  const body = str(fd, "body", 5000);
  if (!body) return;
  await supabase.from("personal_notes").insert({ owner_id: user.id, body });
  done();
}

export async function saveNote(fd: FormData) {
  const { user, supabase } = await owner();
  const body = str(fd, "body", 5000);
  if (!body) return;
  await supabase.from("personal_notes").update({ body, updated_at: new Date().toISOString() }).eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function pinNote(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_notes").update({ pinned: fd.get("on") === "1" }).eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

export async function deleteNote(fd: FormData) {
  const { user, supabase } = await owner();
  await supabase.from("personal_notes").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}

/** Brain dump -> to-do: each line of the note becomes an item on the big list. */
export async function noteToList(fd: FormData) {
  const { user, supabase } = await owner();
  const { data: note } = await supabase.from("personal_notes").select("body").eq("id", str(fd, "id")).eq("owner_id", user.id).single();
  if (!note) return;
  const lines = note.body
    .split("\n")
    .map((l: string) => l.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 50);
  if (lines.length) await supabase.from("personal_todos").insert(lines.map((item: string) => ({ owner_id: user.id, item: item.slice(0, 500) })));
  await supabase.from("personal_notes").delete().eq("id", str(fd, "id")).eq("owner_id", user.id);
  done();
}
