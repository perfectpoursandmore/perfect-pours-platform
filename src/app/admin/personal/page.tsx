import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { loadDays } from "@/lib/personal/data";
import { addDays, label, money, TZ, todayDateString, weekDays } from "@/lib/personal/dates";
import { loadComingUp, loadHabits, loadMoneyMonth, loadTodos, monthOf, streak } from "@/lib/personal/load";
import { PersonalList } from "./PersonalList";
import { ResetForm } from "./ResetForm";
import { HabitToggle, Schedule } from "./bits";
import { addPlan, choreDone, choreSnooze } from "./actions";

/**
 * Personal Dashboard > Today. Kept to what she asked for: a hello banner,
 * ONE big running list, today's schedule (her plans + Perfect Pours events
 * and calls), habits, home jobs due, what's coming up, and money at a glance.
 * On purpose: no Big Three, mood/water check-in, routine checklist, outfit,
 * workout or meal boxes, and the brain dump lives on its own page.
 */
export default async function PersonalToday() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const month = monthOf(today);
  const week = weekDays(today);

  const [todos, things, weekThings, { habits, done }, coming, cash, { data: monthRow }, { data: dueChores }] = await Promise.all([
    loadTodos(supabase, user.id, today),
    loadDays(supabase, user.id, today, today),
    loadDays(supabase, user.id, week[0], week[6]),
    loadHabits(supabase, user.id, addDays(today, -60), today),
    loadComingUp(supabase, user.id, today, 30),
    loadMoneyMonth(supabase, user.id, month),
    supabase.from("personal_months").select("focus").eq("owner_id", user.id).eq("month", month).maybeSingle(),
    supabase.from("personal_chores").select("id, name, next_due").eq("owner_id", user.id).lte("next_due", today).order("next_due"),
  ]);

  const firstName = (user.fullName ?? "").split(" ")[0] || "there";
  const nowHHMM = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  const habitsDone = habits.filter((h) => done.has(`${h.id}|${today}`)).length;
  const todosDone = todos.filter((t) => t.is_done).length;
  const billsThisWeek = weekThings.filter((t) => t.kind === "bill" && t.day >= today);
  const billsNext7 = cash.bills
    .filter((b) => !b.paid && b.date >= today && b.date <= addDays(today, 7))
    .sort((a, b) => a.date.localeCompare(b.date));
  const left = cash.budget != null ? cash.budget - cash.spent : null;
  const daysWithStuff = new Set(weekThings.map((t) => t.day));

  return (
    <div>
      <section className="pp-banner">
        <div style={{ display: "grid", gap: "1rem" }}>
          <div className="pp-strip">
            {week.map((d) => (
              <a key={d} href={`/admin/personal/week?d=${d}`} className={d === today ? "on" : undefined} title={label.long(d)}>
                <small>{label.dow(d).slice(0, 2).toUpperCase()}</small>
                <span>{label.dayNum(d)}</span>
                <small style={{ visibility: daysWithStuff.has(d) ? "visible" : "hidden" }}>•</small>
              </a>
            ))}
          </div>
          <h1 className="pp-hello">
            <span className="serif">Hi {firstName}, it&apos;s </span>
            <b>{label.weekday(today)}.</b>
          </h1>
          {monthRow?.focus ? (
            <p className="pp-focus">Focus this month: {monthRow.focus}</p>
          ) : (
            <p className="pp-focus">
              <a href="/admin/personal/month" style={{ color: "inherit" }}>
                Set a focus for {label.month(month).split(" ")[0]} →
              </a>
            </p>
          )}
        </div>
        <div className="pp-stats">
          <a href="#list" className="pp-stat" style={{ textDecoration: "none" }}>
            <p className="pp-label">To-dos</p>
            <div className="big">
              {todosDone}/{todos.length}
            </div>
            <div className="small">done today</div>
          </a>
          <a href="/admin/personal/habits" className="pp-stat sage" style={{ textDecoration: "none" }}>
            <p className="pp-label">Habits</p>
            <div className="big">
              {habitsDone}/{habits.length}
            </div>
            <div className="small">done today</div>
          </a>
          <a href="/admin/personal/money" className="pp-stat stone" style={{ textDecoration: "none" }}>
            <p className="pp-label">Bills</p>
            <div className="big">{billsThisWeek.length}</div>
            <div className="small">due this week</div>
          </a>
          <a href="/admin/personal/money" className="pp-stat white" style={{ textDecoration: "none" }}>
            <p className="pp-label">Money</p>
            <div className="big">{left != null ? money(left) : money(cash.spent)}</div>
            <div className="small">{left != null ? "left this month" : "spent this month"}</div>
          </a>
        </div>
      </section>

      <div className="pp-grid">
        <PersonalList key={today} initialItems={todos} />

        <div className="pp-card">
          <div className="pp-card-head">
            <p className="pp-label">Today&apos;s schedule</p>
            <a className="right" href="/admin/personal/week">
              This week
            </a>
          </div>
          <Schedule things={things} nowHHMM={nowHHMM} />
          <ResetForm action={addPlan} className="pp-row-form">
            <input type="hidden" name="day" value={today} />
            <input name="time" type="text" placeholder="Time" className="pp-input" style={{ width: 90 }} aria-label="Time (optional)" />
            <input name="title" type="text" placeholder="Add to today" className="pp-input grow" required aria-label="What" />
            <button className="pp-btn" type="submit">
              Add
            </button>
          </ResetForm>
        </div>

        <div className="pp-card sage">
          <div className="pp-card-head">
            <p className="pp-label">Habits</p>
            <a className="right" href="/admin/personal/habits">
              {habits.length ? "Edit" : "Set up"}
            </a>
          </div>
          {habits.length === 0 ? (
            <p className="pp-empty">
              Add your morning and night routine, workouts and water on the <a href="/admin/personal/habits">Habits</a> page.
            </p>
          ) : (
            <ul className="pp-list">
              {habits.map((h) => {
                const on = done.has(`${h.id}|${today}`);
                const s = streak(done, h.id, today);
                return (
                  <li key={h.id}>
                    <HabitToggle id={h.id} day={today} on={on} className={`pp-check${on ? " on" : ""}`} label={on ? `Undo ${h.name}` : `Done: ${h.name}`} />
                    <span className={`pp-text${on ? " done" : ""}`}>
                      {h.name}
                      <span className="pp-sub">{h.part_of_day === "morning" ? "Morning" : h.part_of_day === "night" ? "Night" : "Any time"}</span>
                    </span>
                    {s >= 2 && <span className="pp-tag">{s} days</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="pp-card">
          <div className="pp-card-head">
            <p className="pp-label">Home jobs due</p>
            <a className="right" href="/admin/personal/home">
              All jobs
            </a>
          </div>
          {(dueChores ?? []).length === 0 ? (
            <p className="pp-empty">Nothing due today. 🎉</p>
          ) : (
            <ul className="pp-list">
              {(dueChores ?? []).map((c) => (
                <li key={c.id}>
                  <span className="pp-text">
                    {c.name}
                    {c.next_due < today && <span className="pp-sub">Was due {label.short(c.next_due)}</span>}
                  </span>
                  <form action={choreSnooze}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="pp-btn soft tiny" type="submit">
                      Not today
                    </button>
                  </form>
                  <form action={choreDone}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="pp-btn tiny" type="submit">
                      Done
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pp-card latte">
          <div className="pp-card-head">
            <p className="pp-label">Coming up</p>
            <a className="right" href="/admin/personal/coming-up">
              Birthdays + dates
            </a>
          </div>
          {coming.length === 0 ? (
            <p className="pp-empty">Nothing in the next 30 days.</p>
          ) : (
            <ul className="pp-list">
              {coming.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <span className="pp-when">{c.days === 0 ? "Today" : c.days === 1 ? "Tomorrow" : `${c.days} days`}</span>
                  <span className="pp-text">
                    {c.title}
                    {c.note && <span className="pp-sub">{c.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pp-card">
          <div className="pp-card-head">
            <p className="pp-label">Money this month</p>
            <a className="right" href="/admin/personal/money">
              Money
            </a>
          </div>
          {cash.budget != null ? (
            <div>
              <div>
                <span className="serif" style={{ fontSize: "2.4rem", lineHeight: 1 }}>
                  {money(left)}
                </span>{" "}
                <span className="pp-muted">left of {money(cash.budget)}</span>
              </div>
              <div className="pp-bar" style={{ marginTop: "0.6rem" }}>
                <span style={{ width: `${Math.min(100, Math.max(0, (cash.spent / (cash.budget || 1)) * 100))}%` }} />
              </div>
            </div>
          ) : (
            <p className="pp-empty">
              Spent so far: <strong>{money(cash.spent)}</strong>. Set a monthly budget on the <a href="/admin/personal/money">Money</a> page.
            </p>
          )}
          <p className="pp-label" style={{ marginTop: "0.4rem" }}>
            Bills in the next 7 days
          </p>
          {billsNext7.length === 0 ? (
            <p className="pp-empty">None.</p>
          ) : (
            <ul className="pp-list">
              {billsNext7.map((b) => (
                <li key={b.id}>
                  <span className="pp-when">{b.date === today ? "Today" : label.dow(b.date)}</span>
                  <span className="pp-text">{b.name}</span>
                  {b.amount != null && <span>{money(b.amount)}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
