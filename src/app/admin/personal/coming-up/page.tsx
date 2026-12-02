import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { label, todayDateString } from "@/lib/personal/dates";
import { loadComingUp } from "@/lib/personal/load";
import { ResetForm } from "../ResetForm";
import { addDate, deleteDate } from "../actions";

/** Personal Dashboard > Coming up: birthdays (every year) and one-off due dates. */
export default async function PersonalComingUp() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const rows = await loadComingUp(supabase, user.id, today, null);

  return (
    <div className="pp-split" style={{ marginTop: 0 }}>
      <div className="pp-card latte">
        <p className="pp-label">Coming up</p>
        {rows.length === 0 ? (
          <p className="pp-empty">Nothing yet. Add birthdays and due dates (car registration, renewals, appointments to book) on the right.</p>
        ) : (
          <ul className="pp-list">
            {rows.map((c) => (
              <li key={c.id}>
                <span className="pp-when" style={{ minWidth: "6rem" }}>
                  {c.days === 0 ? "Today" : c.days === 1 ? "Tomorrow" : `${c.days} days`}
                </span>
                <span className="pp-text">
                  {c.yearly ? "🎁 " : ""}
                  {c.title}
                  <span className="pp-sub">
                    {label.long(c.day)}
                    {c.note ? ` · ${c.note}` : ""}
                  </span>
                </span>
                <form action={deleteDate}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className="pp-x" aria-label={`Delete ${c.title}`} title="Delete">
                    ✕
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pp-card">
        <p className="pp-label">Add a date</p>
        <ResetForm action={addDate} className="pp-row-form">
          <input type="text" name="title" placeholder="e.g. Mom's birthday, Car inspection" className="pp-input" required />
          <input type="date" name="day" className="pp-input" required aria-label="Date" />
          <input type="text" name="note" placeholder="Note (optional), like a gift idea" className="pp-input" />
          <label style={{ display: "flex", gap: "0.5rem", alignItems: "center", fontSize: "0.92rem", width: "100%" }}>
            <input type="checkbox" name="yearly" /> Every year (birthdays, anniversaries)
          </label>
          <button type="submit" className="pp-btn">
            Add
          </button>
        </ResetForm>
      </div>
    </div>
  );
}
