import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { loadDays } from "@/lib/personal/data";
import { label, money, monthGrid, shiftMonth, todayDateString } from "@/lib/personal/dates";
import { loadMoneyMonth, monthOf } from "@/lib/personal/load";
import { ResetForm } from "../ResetForm";
import { Chip, Legend } from "../bits";
import { addGoal, deleteGoal, setFocus, toggleGoal } from "../actions";

/** Personal Dashboard > Month: the calendar, the month's focus and goals, money at a glance. */
export default async function PersonalMonth({ searchParams }: { searchParams: { m?: string } }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");
  const supabase = createClient();
  const today = todayDateString();
  const month = /^\d{4}-\d{2}$/.test(searchParams.m ?? "") ? searchParams.m! : monthOf(today);
  const grid = monthGrid(month);

  const [things, { data: monthRow }, { data: goals }, cash] = await Promise.all([
    loadDays(supabase, user.id, grid[0], grid[grid.length - 1]),
    supabase.from("personal_months").select("focus").eq("owner_id", user.id).eq("month", month).maybeSingle(),
    supabase.from("personal_goals").select("id, item, is_done").eq("owner_id", user.id).eq("month", month).order("created_at"),
    loadMoneyMonth(supabase, user.id, month),
  ]);

  return (
    <div>
      <section className="pp-banner" style={{ gridTemplateColumns: "1fr" }}>
        <div className="pp-head-row">
          <a className="pp-arrow" href={`?m=${shiftMonth(month, -1)}`} aria-label="Last month">
            ‹
          </a>
          <h1 className="pp-hello" style={{ fontSize: "2.4rem" }}>
            <span className="serif">{label.month(month).split(" ")[0]} </span>
            <b style={{ fontSize: "0.6em" }}>{month.slice(0, 4)}</b>
          </h1>
          <a className="pp-arrow" href={`?m=${shiftMonth(month, 1)}`} aria-label="Next month">
            ›
          </a>
          {month !== monthOf(today) && (
            <a href="?" style={{ fontSize: "0.85rem" }}>
              Back to this month
            </a>
          )}
        </div>
      </section>

      <div className="pp-split">
        <div className="pp-card" style={{ minWidth: 0 }}>
          <div className="pp-month">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
              <span key={d} className="dow">
                {d}
              </span>
            ))}
            {grid.map((d) => {
              const list = things.filter((t) => t.day === d && !(t.kind === "chore" && t.sub === "overdue"));
              const shown = list.slice(0, 3);
              return (
                <a
                  key={d}
                  href={`/admin/personal/week?d=${d}`}
                  className={`pp-mday${d.slice(0, 7) !== month ? " out" : ""}${d === today ? " today" : ""}`}
                  title={label.long(d)}
                >
                  <span className="n">{label.dayNum(d)}</span>
                  {shown.map((t) => (
                    <Chip key={`${t.kind}-${t.id}-${t.day}`} t={{ ...t, href: undefined }} />
                  ))}
                  {list.length > shown.length && <span className="more">+{list.length - shown.length} more</span>}
                </a>
              );
            })}
          </div>
          <Legend />
        </div>

        <div style={{ display: "grid", gap: "1.1rem" }}>
          <div className="pp-card latte">
            <p className="pp-label">This month&apos;s focus</p>
            <form action={setFocus} className="pp-row-form">
              <input type="hidden" name="month" value={month} />
              <input
                type="text"
                name="focus"
                defaultValue={monthRow?.focus ?? ""}
                placeholder="One thing this month is about"
                className="pp-input grow serif"
                style={{ fontSize: "1.2rem", fontStyle: "italic" }}
              />
              <button className="pp-btn" type="submit">
                Save
              </button>
            </form>
          </div>

          <div className="pp-card">
            <p className="pp-label">Goals for the month</p>
            {(goals ?? []).length > 0 && (
              <ul className="pp-list">
                {(goals ?? []).map((g) => (
                  <li key={g.id}>
                    <form action={toggleGoal}>
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="on" value={g.is_done ? "0" : "1"} />
                      <button type="submit" className={`pp-check${g.is_done ? " on" : ""}`} aria-label={g.is_done ? "Mark not done" : "Mark done"}>
                        {g.is_done ? "✓" : ""}
                      </button>
                    </form>
                    <span className={`pp-text${g.is_done ? " done" : ""}`}>{g.item}</span>
                    <form action={deleteGoal}>
                      <input type="hidden" name="id" value={g.id} />
                      <button type="submit" className="pp-x" aria-label="Delete">
                        ✕
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <ResetForm action={addGoal} className="pp-row-form">
              <input type="hidden" name="month" value={month} />
              <input type="text" name="item" placeholder="Add a goal for the month" className="pp-input grow" required />
              <button className="pp-btn" type="submit">
                +
              </button>
            </ResetForm>
          </div>

          <div className="pp-card">
            <div className="pp-card-head">
              <p className="pp-label">Money this month</p>
              <a className="right" href="/admin/personal/money">
                Money
              </a>
            </div>
            <div className="pp-muted" style={{ fontSize: "0.9rem" }}>
              Money in: <strong style={{ color: "var(--pp-ink)" }}>{money(cash.moneyIn)}</strong> · Spent:{" "}
              <strong style={{ color: "var(--pp-ink)" }}>{money(cash.spent)}</strong>
            </div>
            {cash.budget != null && (
              <>
                <div>
                  <span className="serif" style={{ fontSize: "2.2rem", lineHeight: 1 }}>
                    {money(cash.budget - cash.spent)}
                  </span>{" "}
                  <span className="pp-muted">left of {money(cash.budget)}</span>
                </div>
                <div className="pp-bar">
                  <span style={{ width: `${Math.min(100, Math.max(0, (cash.spent / (cash.budget || 1)) * 100))}%` }} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
