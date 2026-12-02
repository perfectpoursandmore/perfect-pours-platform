"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { todayDateString } from "@/lib/calendar-dates";

/**
 * Lets the planner be left open on her computer: when the date changes (or
 * she comes back to the tab the next morning) the page reloads itself to
 * the new day, so yesterday's checked items drop off on their own.
 */
export function DayWatcher({ today }: { today: string }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => {
      if (todayDateString() !== today) router.refresh();
    };
    const timer = window.setInterval(check, 5 * 60 * 1000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [today, router]);
  return null;
}
