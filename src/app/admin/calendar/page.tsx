import { createClient } from "@/lib/supabase/server";
import { EVENT_TYPE_LABELS, EVENT_STATUS_LABELS, formatDate } from "@/lib/labels";
import {
  addDays,
  addMonths,
  firstOfMonth,
  monthGridDates,
  monthLabel,
  todayDateString,
  weekDates,
  weekLabel,
} from "@/lib/calendar-dates";
import type { CalendarEvent } from "./types";
import { clientName, shortArrivalTime } from "./types";
import { EventChip, EventNameLink } from "./EventChip";
import { EventQuickView } from "./EventQuickView";
import { QuickAddEvent } from "./QuickAddEvent";

type ViewMode = "month" | "week" | "agenda";

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: { view?: string; date?: string; quickadd?: string };
}) {
  const supabase = createClient();
  const view: ViewMode =
    searchParams.view === "week" || searchParams.view === "agenda" ? (searchParams.view as ViewMode) : "month";

  const today = todayDateString();
  const anchor = searchParams.date && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date) ? searchParams.date : today;

  // Booked events, plus inquiries shown as HOLDs so a pending request still
  // makes its date look taken (nobody books over it). Cancelled events are
  // left off entirely so the date reads as open again; the event itself
  // is kept and still shows on the Events list.
  const relevantStatuses = ["booked", "completed", "inquiry"];

  let rangeStart = anchor;
  let rangeEnd = anchor;
  let gridDates: string[] = [];

  if (view === "month") {
    const [y, m] = anchor.split("-").map(Number);
    gridDates = monthGridDates(y, m);
    rangeStart = gridDates[0];
    rangeEnd = gridDates[gridDates.length - 1];
  } else if (view === "week") {
    gridDates = weekDates(anchor);
    rangeStart = gridDates[0];
    rangeEnd = gridDates[6];
  } else {
    rangeStart = today;
    rangeEnd = addDays(today, 180);
  }

  const { data: events } = await supabase
    .from("events")
    .select("id, name, event_type, event_date, venue_name, city, status, staff_arrival_time, clients(first_name, last_name)")
    .in("status", relevantStatuses)
    .gte("event_date", rangeStart)
    .lte("event_date", rangeEnd)
    .order("event_date", { ascending: true })
    // Earliest staff arrival first within a day; events with no arrival time go last.
    .order("staff_arrival_time", { ascending: true, nullsFirst: false });

  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const event of (events ?? []) as CalendarEvent[]) {
    const list = eventsByDate.get(event.event_date) ?? [];
    list.push(event);
    eventsByDate.set(event.event_date, list);
  }

  const [y, m] = anchor.split("-").map(Number);

  // Year total for the year being viewed (the current year in Agenda view).
  // Counts booked and completed events only: holds (inquiries), cancelled
  // events and consultation calls are left out.
  const countYear = view === "agenda" ? Number(today.slice(0, 4)) : y;
  const [{ count: yearTotal }, { count: yearAhead }] = await Promise.all([
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .in("status", ["booked", "completed"])
      .gte("event_date", `${countYear}-01-01`)
      .lte("event_date", `${countYear}-12-31`),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .in("status", ["booked", "completed"])
      .gt("event_date", today)
      .gte("event_date", `${countYear}-01-01`)
      .lte("event_date", `${countYear}-12-31`),
  ]);

  const prevHref =
    view === "month"
      ? `/admin/calendar?view=month&date=${addMonths(firstOfMonth(y, m), -1)}`
      : view === "week"
        ? `/admin/calendar?view=week&date=${addDays(anchor, -7)}`
        : `/admin/calendar?view=agenda`;
  const nextHref =
    view === "month"
      ? `/admin/calendar?view=month&date=${addMonths(firstOfMonth(y, m), 1)}`
      : view === "week"
        ? `/admin/calendar?view=week&date=${addDays(anchor, 7)}`
        : `/admin/calendar?view=agenda`;
  const todayHref = `/admin/calendar?view=${view}&date=${today}`;

  const heading = view === "month" ? monthLabel(y, m) : view === "week" ? weekLabel(anchor) : "Upcoming";

  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <EventQuickView />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Calendar</h1>
          <p style={{ color: "var(--color-muted)", margin: "0.3rem 0 0" }}>Every booked event, plus HOLDs for requests that aren&apos;t confirmed yet. Click one for a quick view.</p>
          <p className="small" style={{ margin: "0.4rem 0 0", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <a href="/admin/events">List of all events (incl. past)</a>
            <a href="/admin/events/import-times">Import from spreadsheet</a>
          </p>
          <p className="calendar-legend" style={{ margin: "0.5rem 0 0" }}>
            <span className="l-hold">Hold</span>
            <span className="l-booked">Booked</span>
            <span className="l-done">Done</span>
          </p>
          <p style={{ margin: "0.6rem 0 0", fontSize: "1.05rem" }}>
            <strong>
              {countYear}: {yearTotal ?? 0} {yearTotal === 1 ? "event" : "events"}
            </strong>
            {yearAhead ? (
              <span className="muted"> ({yearAhead} still coming up)</span>
            ) : null}
            <span className="muted small" style={{ display: "block" }}>
              Booked and done events only. Holds, cancelled events and calls aren&apos;t counted.
            </span>
          </p>
        </div>
        <QuickAddEvent defaultDate={anchor} autoOpen={searchParams.quickadd === "1"} />
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <ViewTab href={`/admin/calendar?view=month&date=${anchor}`} active={view === "month"} label="Month" />
          <ViewTab href={`/admin/calendar?view=week&date=${anchor}`} active={view === "week"} label="Week" />
          <ViewTab href={`/admin/calendar?view=agenda`} active={view === "agenda"} label="Agenda" />
        </div>

        {view !== "agenda" && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <a href={prevHref} aria-label="Previous" style={navButtonStyle}>
              ←
            </a>
            <strong style={{ minWidth: 160, textAlign: "center" }}>{heading}</strong>
            <a href={nextHref} aria-label="Next" style={navButtonStyle}>
              →
            </a>
            <a href={todayHref} style={{ ...navButtonStyle, width: "auto", padding: "0 0.75rem" }}>
              Today
            </a>
          </div>
        )}
      </div>

      {view === "month" && (
        <MonthGrid gridDates={gridDates} currentMonth={m} eventsByDate={eventsByDate} />
      )}

      {view === "week" && <WeekGrid gridDates={gridDates} eventsByDate={eventsByDate} />}

      {view === "agenda" && <Agenda events={(events ?? []) as CalendarEvent[]} />}
    </div>
  );
}

function ViewTab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <a
      href={href}
      style={{
        padding: "0.5rem 0.9rem",
        borderRadius: 8,
        border: "1px solid var(--color-border)",
        background: active ? "var(--color-accent)" : "none",
        color: active ? "#fff" : "inherit",
        textDecoration: "none",
        fontSize: "0.9rem",
      }}
    >
      {label}
    </a>
  );
}

const navButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 32,
  height: 32,
  borderRadius: 8,
  border: "1px solid var(--color-border)",
  textDecoration: "none",
  color: "inherit",
};

function MonthGrid({
  gridDates,
  currentMonth,
  eventsByDate,
}: {
  gridDates: string[];
  currentMonth: number;
  eventsByDate: Map<string, CalendarEvent[]>;
}) {
  const weeks: string[][] = [];
  for (let i = 0; i < gridDates.length; i += 7) weeks.push(gridDates.slice(i, i + 7));

  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div className="calendar-grid" style={{ display: "grid", borderBottom: "1px solid var(--color-border)" }}>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} style={{ padding: "0.5rem", fontSize: "0.8rem", color: "var(--color-muted)", textAlign: "center" }}>
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week, i) => (
        <div key={i} className="calendar-grid" style={{ display: "grid" }}>
          {week.map((dateStr) => {
            const dayNum = Number(dateStr.split("-")[2]);
            const inMonth = Number(dateStr.split("-")[1]) === currentMonth;
            const dayEvents = eventsByDate.get(dateStr) ?? [];
            return (
              <div
                key={dateStr}
                style={{
                  minHeight: 90,
                  padding: "0.35rem",
                  borderTop: "1px solid var(--color-border)",
                  borderLeft: "1px solid var(--color-border)",
                  opacity: inMonth ? 1 : 0.4,
                }}
              >
                <div style={{ fontSize: "0.8rem", color: "var(--color-muted)", marginBottom: "0.25rem" }}>{dayNum}</div>
                {dayEvents.slice(0, 3).map((event) => (
                  <EventChip key={event.id} event={event} />
                ))}
                {dayEvents.length > 3 && (
                  <a
                    href={`/admin/calendar?view=week&date=${dateStr}`}
                    style={{
                      display: "block",
                      fontSize: "0.72rem",
                      color: "var(--color-accent)",
                      textDecoration: "none",
                    }}
                  >
                    +{dayEvents.length - 3} more
                  </a>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function WeekGrid({
  gridDates,
  eventsByDate,
}: {
  gridDates: string[];
  eventsByDate: Map<string, CalendarEvent[]>;
}) {
  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      <div className="calendar-grid" style={{ display: "grid" }}>
        {gridDates.map((dateStr) => {
          const [, monthNum, dayNum] = dateStr.split("-").map(Number);
          const dayEvents = eventsByDate.get(dateStr) ?? [];
          return (
            <div key={dateStr} style={{ minHeight: 220, padding: "0.5rem", borderTop: "1px solid var(--color-border)", borderLeft: "1px solid var(--color-border)" }}>
              <div style={{ fontSize: "0.8rem", color: "var(--color-muted)", marginBottom: "0.5rem" }}>
                {monthNum}/{dayNum}
              </div>
              {dayEvents.length === 0 ? (
                <div style={{ fontSize: "0.78rem", color: "var(--color-muted)" }}>—</div>
              ) : (
                dayEvents.map((event) => (
                  <div key={event.id} style={{ marginBottom: "0.5rem" }}>
                    <EventChip event={event} />
                    <div style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>
                      {EVENT_TYPE_LABELS[event.event_type] ?? event.event_type}
                    </div>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Agenda({ events }: { events: CalendarEvent[] }) {
  if (events.length === 0) {
    return (
      <div className="card">
        <p style={{ margin: 0, color: "var(--color-muted)" }}>Nothing booked in the next 6 months.</p>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: 0 }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid var(--color-border)" }}>
            <th style={{ padding: "0.75rem 1rem" }}>Date</th>
            <th style={{ padding: "0.75rem 1rem" }}>Event</th>
            <th style={{ padding: "0.75rem 1rem" }}>Client</th>
            <th style={{ padding: "0.75rem 1rem" }}>Location</th>
            <th style={{ padding: "0.75rem 1rem" }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
              <td style={{ padding: "0.75rem 1rem", whiteSpace: "nowrap" }}>
                {formatDate(event.event_date)}
                {shortArrivalTime(event) && <span style={{ color: "var(--color-muted)" }}>, {shortArrivalTime(event)}</span>}
              </td>
              <td style={{ padding: "0.75rem 1rem" }}>
                <EventNameLink event={event} />{" "}
                <span style={{ color: "var(--color-muted)", fontSize: "0.85rem" }}>
                  ({EVENT_TYPE_LABELS[event.event_type] ?? event.event_type})
                </span>
              </td>
              <td style={{ padding: "0.75rem 1rem" }}>{clientName(event) ?? "—"}</td>
              <td style={{ padding: "0.75rem 1rem" }}>{[event.venue_name, event.city].filter(Boolean).join(", ") || "—"}</td>
              <td style={{ padding: "0.75rem 1rem" }}>{EVENT_STATUS_LABELS[event.status] ?? event.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
