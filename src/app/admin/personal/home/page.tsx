import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { daysBetween, everyLabel, label, todayDateString } from "@/lib/personal/dates";
import { ResetForm } from "../ResetForm";
import { addChore, choreDone, deleteChore } from "../actions";

const IDEAS = ["Change sheets", "Vacuum", "Clean bathrooms", "Wipe down kitchen", "Take out recycling", "Water plants", "Change furnace filter", "Clean out fridge"];

/**
 * Personal Dashboard > Home jobs: cleaning and home upkeep that repeats.
 * Tap Done and it schedules itself again (every week, every 3 months...).
 * Jobs due today or overdue show on the Today page.
 */
export default async function PersonalHome() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const { data } = await supabase
    .from("personal_chores")
    .select("id, name, every_n, unit, next_due, last_done")
    .eq("owner_id", user.id)
    .order("next_due");
  const chores = data ?? [];

  const when = (d: string) => {
    const n = daysBetween(today, d);
    if (n < 0) return `Overdue (${label.short(d)})`;
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n < 7) return label.weekday(d);
    return label.short(d);
  };

  return (
    <div className="pp-split" style={{ marginTop: 0 }}>
      <div className="pp-card">
        <div className="pp-card-head">
          <p className="pp-label">Cleaning + home jobs</p>
          <span className="right">{chores.length} jobs</span>
        </div>
        {chores.length === 0 ? (
          <p className="pp-empty">No home jobs yet. Add one on the right and it will remind you when it&apos;s due again.</p>
        ) : (
          <ul className="pp-list">
            {chores.map((c) => (
              <li key={c.id}>
                <span className="pp-when" style={{ minWidth: "6.5rem", color: c.next_due < today ? "var(--color-accent)" : undefined }}>
                  {when(c.next_due)}
                </span>
                <span className="pp-text">
                  {c.name}
                  <span className="pp-sub">
                    {everyLabel(c.every_n, c.unit)}
                    {c.last_done ? ` · last done ${label.short(c.last_done)}` : ""}
                  </span>
                </span>
                {c.next_due <= today && (
                  <form action={choreDone}>
                    <input type="hidden" name="id" value={c.id} />
                    <button type="submit" className="pp-btn tiny">
                      Done
                    </button>
                  </form>
                )}
                <form action={deleteChore}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className="pp-x" aria-label={`Delete ${c.name}`} title="Delete">
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pp-card sage">
        <p className="pp-label">Add a home job</p>
        <ResetForm action={addChore} className="pp-row-form">
          <input type="text" name="name" list="chore-ideas" placeholder="e.g. Change sheets" className="pp-input" required />
          <datalist id="chore-ideas">
            {IDEAS.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
          <span style={{ fontSize: "0.9rem" }}>Every</span>
          <input type="number" name="every" min={1} max={365} defaultValue={1} className="pp-input" style={{ width: 70 }} aria-label="How often" />
          <select name="unit" defaultValue="week" style={{ width: "auto" }} aria-label="Days, weeks or months">
            <option value="day">day(s)</option>
            <option value="week">week(s)</option>
            <option value="month">month(s)</option>
          </select>
          <label style={{ fontSize: "0.9rem", display: "grid", gap: "0.25rem", width: "100%" }}>
            First time it&apos;s due
            <input type="date" name="start" defaultValue={today} className="pp-input" />
          </label>
          <button type="submit" className="pp-btn">
            Add job
          </button>
        </ResetForm>
      </div>
    </div>
  );
}
