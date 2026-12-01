// Shared between the calendar page (server) and the client-side chip/quick
// view components -- kept separate from page.tsx so client components can
// import the type without pulling in server-only code.

export type CalendarEvent = {
  id: string;
  name: string;
  event_type: string;
  event_date: string;
  venue_name: string | null;
  city: string | null;
  status: string;
  // "Staff arrival" on the event page -- what the calendar shows, since
  // that's when Faith's team has to be there. Null if not set yet.
  staff_arrival_time: string | null;
  clients: { first_name: string; last_name: string } | { first_name: string; last_name: string }[] | null;
};

export function clientName(event: CalendarEvent): string | null {
  const client = Array.isArray(event.clients) ? event.clients[0] : event.clients;
  return client ? `${client.first_name} ${client.last_name}` : null;
}

// Short staff arrival time for calendar chips: "5pm", "5:30pm". Empty
// string when no arrival time is set yet, so the chip just shows the name
// (deliberately no fallback to the event start, which would read as an
// arrival time and send staff at the wrong hour).
export function shortArrivalTime(event: CalendarEvent, timeZone = "America/New_York"): string {
  if (!event.staff_arrival_time) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(event.staff_arrival_time));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const minute = get("minute");
  return `${get("hour")}${minute === "00" ? "" : `:${minute}`}${get("dayPeriod").toLowerCase()}`;
}

// What the chip calls the event: the client's name when there is one
// (that's who Faith thinks of), otherwise the event's own name.
export function chipLabel(event: CalendarEvent): string {
  return clientName(event) ?? event.name;
}
