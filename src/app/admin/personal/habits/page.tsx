import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { addDays, label, todayDateString, weekDays } from "@/lib/personal/dates";
import { loadHabits, streak } from "@/lib/personal/load";
import { ResetForm } from "../ResetForm";
import { HabitToggle } from "../bits";
import { addHabit, deleteHabit } from "../actions";

const PARTS = [
  { key: "morning", label: "Morning" },
  { key: "any", label: "Any time" },
  { key: "night", label: "Night" },
] as const;

/**
 * Personal Dashboard > Habits. This one list also covers the morning and
 * night routine, workouts and water (she asked for one tracker, not separate
 * routine / water / workout boxes). Tap a square to mark a day.
 */
export default async function PersonalHabits() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const days = weekDays(today);
  const { habits, done } = await loadHabits(supabase, user.id, addDays(today, -90), days[6]);

  return (
    <div className="pp-split" style={{ marginTop: 0 }}>
      <div className="pp-card">
        <div className="pp-card-head">
          <p className="pp-label">Habits this week</p>
          <span className="right">Tap a square to mark it</span>
        </div>
        {habits.length === 0 ? (
          <p className="pp-empty">No habits yet. Add your first one on the right, like &quot;Drink 8 glasses of water&quot; or &quot;Skincare&quot;.</p>
        ) : (
          PARTS.filter((p) => habits.some((h) => h.part_of_day === p.key)).map((p) => (
            <div key={p.key} style={{ display: "grid", gap: "0.4rem" }}>
              <p className="pp-label pp-muted" style={{ marginTop: "0.4rem" }}>
                {p.label}
              </p>
              <div className="pp-habits">
                <span />
                {days.map((d) => (
                  <span key={d} className="h">
                    {label.dow(d).slice(0, 2)}
                  </span>
                ))}
                {habits
                  .filter((h) => h.part_of_day === p.key)
                  .map((h) => {
                    const s = streak(done, h.id, today);
                    return (
                      <Row key={h.id} id={h.id} days={days} today={today} done={done}>
                        <span className="name" style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                          <span style={{ flex: 1 }}>
                            {h.name}
                            {s >= 2 && <span className="pp-sub">{s} days in a row</span>}
                          </span>
                          <form action={deleteHabit}>
                            <input type="hidden" name="id" value={h.id} />
                            <button type="submit" className="pp-x" aria-label={`Delete ${h.name}`} title="Delete habit">
                              ✕
                            </button>
                          </form>
                        </span>
                      </Row>
                    );
                  })}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pp-card sage">
        <p className="pp-label">Add a habit</p>
        <ResetForm action={addHabit} className="pp-row-form">
          <input type="text" name="name" placeholder="e.g. Make the bed, Workout, 8 glasses of water" className="pp-input" required />
          <select name="part" defaultValue="any" aria-label="When">
            <option value="morning">Morning routine</option>
            <option value="any">Any time</option>
            <option value="night">Night routine</option>
          </select>
          <button type="submit" className="pp-btn">
            Add habit
          </button>
        </ResetForm>
        <p className="pp-muted" style={{ margin: 0, fontSize: "0.85rem" }}>
          Keep it short. A few habits you actually do beat a long list.
        </p>
      </div>
    </div>
  );
}

function Row({ id, days, today, done, children }: { id: string; days: string[]; today: string; done: Set<string>; children: React.ReactNode }) {
  return (
    <>
      {children}
      {days.map((d) => {
        const on = done.has(`${id}|${d}`);
        if (d > today) return <span key={d} className="pp-cell future" />;
        return <HabitToggle key={d} id={id} day={d} on={on} className={`pp-cell${on ? " on" : ""}${d === today ? " today" : ""}`} label={label.long(d)} />;
      })}
    </>
  );
}
