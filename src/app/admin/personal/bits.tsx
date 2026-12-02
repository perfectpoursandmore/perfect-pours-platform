import type { DayThing } from "@/lib/personal/data";
import { timeLabel } from "@/lib/personal/dates";
import { deletePlan, toggleHabit } from "./actions";

// Small pieces shared by the personal pages.

export function HabitToggle({ id, day, on, className, label }: { id: string; day: string; on: boolean; className?: string; label: string }) {
  return (
    <form action={toggleHabit} style={{ display: "contents" }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <button type="submit" className={className} aria-label={label} aria-pressed={on} title={label}>
        {className?.includes("pp-check") && on ? "✓" : ""}
      </button>
    </form>
  );
}

const KIND_TAG: Partial<Record<DayThing["kind"], string>> = {
  work: "Work",
  call: "Work",
  bill: "Bill",
  date: "🎁",
  chore: "Home",
};

/** One day's schedule: timed things first, in order; untimed after. */
export function Schedule({ things, nowHHMM }: { things: DayThing[]; nowHHMM?: string }) {
  const timed = things.filter((t) => t.time && (t.kind === "plan" || t.kind === "work" || t.kind === "call"));
  const untimed = things.filter((t) => !timed.includes(t) && (t.kind === "plan" || t.kind === "work" || t.kind === "call"));
  const rows = [...timed, ...untimed];
  if (rows.length === 0) return <p className="pp-empty">Nothing planned. Add something below if you like.</p>;
  return (
    <ul className="pp-sched">
      {rows.map((t) => {
        const past = nowHHMM && t.time && t.time < nowHHMM;
        const work = t.kind === "work" || t.kind === "call";
        return (
          <li key={`${t.kind}-${t.id}`} className={`${work ? "work" : ""}${past ? " past" : ""}`}>
            <span className="t">{t.time ? timeLabel(t.time) : "Any time"}</span>
            <span className="pp-text">
              {t.href ? <a href={t.href}>{t.title}</a> : t.title}
              {work && <span className="pp-sub">Perfect Pours</span>}
            </span>
            {t.kind === "plan" && (
              <form action={deletePlan}>
                <input type="hidden" name="id" value={t.id} />
                <button type="submit" className="pp-x" aria-label="Remove" title="Remove">
                  ✕
                </button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A compact chip for week/month views. */
export function Chip({ t }: { t: DayThing }) {
  const tag = KIND_TAG[t.kind];
  const text = `${t.time && t.kind !== "bill" ? `${timeLabel(t.time)} ` : ""}${t.kind === "bill" ? "$ " : ""}${t.kind === "date" ? "🎁 " : ""}${t.title}`;
  const title = `${tag && t.kind !== "date" ? `${tag}: ` : ""}${text}${t.sub ? ` (${t.sub})` : ""}`;
  return t.href ? (
    <a className={`pp-chip ${t.kind}`} href={t.href} title={title}>
      {text}
    </a>
  ) : (
    <span className={`pp-chip ${t.kind}`} title={title}>
      {text}
    </span>
  );
}

export function Legend() {
  return (
    <div className="pp-legend">
      <span>
        <i style={{ background: "var(--pp-stone)", borderLeft: "3px solid #b9ad9f" }} /> My plans
      </span>
      <span>
        <i style={{ background: "#f3e7ea", borderLeft: "3px solid var(--color-accent)" }} /> Perfect Pours
      </span>
      <span>
        <i style={{ background: "var(--pp-latte)" }} /> Birthdays + dates
      </span>
      <span>
        <i style={{ background: "#fff", border: "1px solid var(--pp-line)" }} /> Bills
      </span>
      <span>
        <i style={{ background: "var(--pp-sage)" }} /> Home jobs
      </span>
    </div>
  );
}
