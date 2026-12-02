import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { loadDays } from "@/lib/personal/data";
import { addDays, label, todayDateString, weekDays } from "@/lib/personal/dates";
import { loadHabits, loadTodos } from "@/lib/personal/load";
import { ResetForm } from "../ResetForm";
import { Chip, HabitToggle, Legend } from "../bits";
import { addPlan } from "../actions";

/** Personal Dashboard > Week: seven days side by side, plus this week's habits. */
export default async function PersonalWeek({ searchParams }: { searchParams: { d?: string } }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.d ?? "") ? searchParams.d! : today;
  const days = weekDays(anchor);

  const [things, { habits, done }, todos] = await Promise.all([
    loadDays(supabase, user.id, days[0], days[6]),
    loadHabits(supabase, user.id, days[0], days[6]),
    loadTodos(supabase, user.id, today),
  ]);

  const plansCount = things.filter((t) => t.kind === "plan" || t.kind === "work" || t.kind === "call").length;
  const bills = things.filter((t) => t.kind === "bill").length;
  const pastDays = days.filter((d) => d <= today).length;
  const possible = habits.length * pastDays;
  const habitPct = possible ? Math.round((days.filter((d) => d <= today).reduce((n, d) => n + habits.filter((h) => done.has(`${h.id}|${d}`)).length, 0) / possible) * 100) : 0;

  return (
    <div>
      <section className="pp-banner">
        <div style={{ display: "grid", gap: "0.9rem" }}>
          <p className="pp-label" style={{ color: "#e9dfd3" }}>
            This week
          </p>
          <div className="pp-head-row">
            <a className="pp-arrow" href={`?d=${addDays(days[0], -7)}`} aria-label="Last week">
              ‹
            </a>
            <span className="serif" style={{ fontSize: "1.7rem" }}>
              {label.short(days[0])} to {label.short(days[6])}
            </span>
            <a className="pp-arrow" href={`?d=${addDays(days[0], 7)}`} aria-label="Next week">
              ›
            </a>
            {anchor !== today && (
              <a href="?" style={{ fontSize: "0.85rem" }}>
                Back to this week
              </a>
            )}
          </div>
        </div>
        <div className="pp-stats">
          <div className="pp-stat">
            <p className="pp-label">To-dos left</p>
            <div className="big">{todos.filter((t) => !t.is_done).length}</div>
          </div>
          <div className="pp-stat sage">
            <p className="pp-label">Habits</p>
            <div className="big">{habitPct}%</div>
            <div className="small">so far this week</div>
          </div>
          <div className="pp-stat stone">
            <p className="pp-label">Plans</p>
            <div className="big">{plansCount}</div>
          </div>
          <div className="pp-stat white">
            <p className="pp-label">Bills due</p>
            <div className="big">{bills}</div>
          </div>
        </div>
      </section>

      <div className="pp-week">
        {days.map((d) => {
          const list = things.filter((t) => t.day === d);
          return (
            <div key={d} className={`pp-day${d === today ? " today" : ""}`}>
              <div className="pp-day-head">
                <b>{label.dow(d).toUpperCase()}</b>
                <span>{label.dayNum(d)}</span>
              </div>
              {list.map((t) => (
                <Chip key={`${t.kind}-${t.id}-${t.day}`} t={t} />
              ))}
              <ResetForm action={addPlan}>
                <input type="hidden" name="day" value={d} />
                <input type="text" name="title" className="pp-input" placeholder="+ add" aria-label={`Add to ${label.long(d)}`} />
              </ResetForm>
            </div>
          );
        })}
      </div>
      <div style={{ margin: "0.8rem 0 0" }}>
        <Legend />
        <p className="pp-muted" style={{ fontSize: "0.82rem", margin: "0.4rem 0 0" }}>
          Tip: type a time first to put it on the schedule, like &quot;3 dentist&quot; or &quot;9:30am call mom&quot;.
        </p>
      </div>

      <div className="pp-card" style={{ marginTop: "1.1rem" }}>
        <div className="pp-card-head">
          <p className="pp-label">Habits this week</p>
          <a className="right" href="/admin/personal/habits">
            Edit habits
          </a>
        </div>
        {habits.length === 0 ? (
          <p className="pp-empty">No habits yet.</p>
        ) : (
          <div className="pp-habits">
            <span />
            {days.map((d) => (
              <span key={d} className="h">
                {label.dow(d).slice(0, 2)}
              </span>
            ))}
            {habits.map((h) => (
              <HabitRow key={h.id} id={h.id} name={h.name} days={days} today={today} done={done} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HabitRow({ id, name, days, today, done }: { id: string; name: string; days: string[]; today: string; done: Set<string> }) {
  return (
    <>
      <span className="name">{name}</span>
      {days.map((d) => {
        const on = done.has(`${id}|${d}`);
        if (d > today) return <span key={d} className="pp-cell future" />;
        return <HabitToggle key={d} id={id} day={d} on={on} className={`pp-cell${on ? " on" : ""}${d === today ? " today" : ""}`} label={`${name}, ${label.long(d)}`} />;
      })}
    </>
  );
}
