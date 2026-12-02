import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { addDays, todayDateString } from "@/lib/calendar-dates";
import { PERSONAL_SETUP_SQL, startOfTodayIso } from "@/lib/personal-todos";
import { PersonalList, type PersonalItem } from "./PersonalList";

export const dynamic = "force-dynamic";

const TZ = "America/New_York";

/** The Eastern calendar date an instant falls on, as "YYYY-MM-DD". */
function easternDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** "" for today, "from yesterday", "from Mon", or "from Nov 24" for older. */
function carriedLabel(createdDate: string, today: string): string {
  if (createdDate >= today) return "";
  if (createdDate === addDays(today, -1)) return "from yesterday";
  const d = new Date(`${createdDate}T12:00:00Z`);
  if (createdDate > addDays(today, -7)) return `from ${d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}`;
  return `from ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
}

/**
 * Personal Dashboard: only for Faith's own login (admin area, and each row
 * belongs to the login that wrote it). One running list: type it in each
 * morning; anything not checked off rolls over to the next day on its own.
 * Room is left below the list for weekly cleaning / home upkeep later.
 */
export default async function PersonalDashboardPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");

  const supabase = createClient();
  const today = todayDateString();
  const { data, error } = await supabase
    .from("personal_todos")
    .select("id, item, is_done, done_at, created_at")
    .eq("owner_id", user.id)
    // Everything still open, plus whatever was checked off today.
    .or(`is_done.eq.false,done_at.gte.${startOfTodayIso()}`)
    .order("created_at", { ascending: true });

  const ready = !error;
  const items: PersonalItem[] = (data ?? []).map((t) => ({
    id: t.id,
    item: t.item,
    is_done: t.is_done,
    carried: t.is_done ? "" : carriedLabel(easternDate(t.created_at), today),
  }));

  const dateLabel = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const firstName = (user.fullName ?? "").split(" ")[0];

  return (
    <div style={{ display: "grid", gap: "1.5rem", maxWidth: 720 }}>
      <div>
        <h1 style={{ margin: 0 }}>Personal Dashboard</h1>
        <p className="muted" style={{ margin: "0.2rem 0 0" }}>
          {dateLabel}
          {firstName ? ` · Just for you, ${firstName}. Staff can't see this page.` : " · Just for you. Staff can't see this page."}
        </p>
      </div>

      {!ready ? (
        <details className="notice" open>
          <summary>
            <strong>One-time setup</strong> to turn on your Personal Dashboard.
          </summary>
          <p style={{ margin: "0.5rem 0 0.4rem" }}>
            In Supabase, open the SQL Editor, paste all of this in and click Run. Then refresh this page and this box goes away.
          </p>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "0.82rem", background: "#fff", padding: "0.6rem", borderRadius: 6 }}>
            {PERSONAL_SETUP_SQL}
          </pre>
        </details>
      ) : (
        <PersonalList key={today} initialItems={items} today={today} />
      )}
    </div>
  );
}
