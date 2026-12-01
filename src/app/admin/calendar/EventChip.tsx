"use client";

import type { MouseEvent } from "react";
import type { CalendarEvent } from "./types";
import { chipLabel, clientName, shortArrivalTime } from "./types";
import { isPlainLeftClick, openEventQuickView } from "./quickview-bus";

// A plain left-click opens the quick-view popover in place; cmd/ctrl/shift
// -click and middle-click still fall through to the real link, so the
// event's full page is one modifier-click away as always.
function handleClick(eventId: string) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainLeftClick(e)) return;
    e.preventDefault();
    openEventQuickView(eventId);
  };
}

// Small block chip used in the month and week grids. Reads
// "5pm - Sarah Smith": staff arrival time, then the client's name. On a phone the
// time sits on its own line so the name isn't cut down to a couple of
// letters (see .event-chip in globals.css).
export function EventChip({ event }: { event: CalendarEvent }) {
  const client = clientName(event);
  const time = shortArrivalTime(event);
  const label = chipLabel(event);
  const hold = event.status === "inquiry";
  // Yellow = hold, green = booked, gray = done (see globals.css).
  const chipClass = hold ? "chip-hold" : event.status === "completed" ? "chip-done" : "chip-booked";
  return (
    <a
      href={`/admin/events/${event.id}`}
      onClick={handleClick(event.id)}
      className={`event-chip ${chipClass}`}
      title={`${hold ? "HOLD: " : ""}${time ? `${time} - ` : ""}${label}${client && event.name !== client ? ` (${event.name})` : ""}`}
    >
      {hold && <strong className="event-chip-hold">HOLD </strong>}
      {time && (
        <span className="event-chip-time">
          {time}
          <span className="event-chip-dash"> - </span>
        </span>
      )}
      <span className="event-chip-name">{label}</span>
    </a>
  );
}

// Plain inline-text link used in the agenda table -- same click behavior,
// no chip styling since it already sits in a table cell.
export function EventNameLink({ event }: { event: CalendarEvent }) {
  return (
    <a href={`/admin/events/${event.id}`} onClick={handleClick(event.id)}>
      {event.status === "inquiry" ? "HOLD: " : ""}
      {event.name}
    </a>
  );
}
