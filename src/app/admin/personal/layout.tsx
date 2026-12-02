import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/roles";
import { todayDateString } from "@/lib/personal/dates";
import { PERSONAL_SETUP_SQL } from "@/lib/personal/setup-sql";
import { PersonalTabs } from "./PersonalTabs";
import { DayWatcher } from "./DayWatcher";

export const dynamic = "force-dynamic";

/**
 * Faith's personal planner. Lives inside the admin area (staff can never
 * open it) and every row belongs to the login that wrote it. Its own calm
 * cream-and-latte look; the pages are pills along the top so the side menu
 * stays a single "Personal Dashboard" item.
 */
export default async function PersonalLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/login");

  // Before the one-time setup has been run, the tables don't exist yet.
  const supabase = createClient();
  const { error } = await supabase.from("personal_settings").select("owner_id").limit(1);
  const ready = !error;

  return (
    <div className="pp">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap"
      />
      <DayWatcher today={todayDateString()} />
      <PersonalTabs />
      {ready ? (
        children
      ) : (
        <div className="pp-card" style={{ maxWidth: 760 }}>
          <p className="pp-label">One-time setup</p>
          <p style={{ margin: 0 }}>
            To turn on your Personal Dashboard: in Supabase, open the <strong>SQL Editor</strong>, paste all of this in, and click{" "}
            <strong>Run</strong>. Then refresh this page and this box goes away.
          </p>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: "0.78rem", background: "var(--pp-stone)", padding: "0.8rem", borderRadius: 12, maxHeight: 360, overflow: "auto" }}>
            {PERSONAL_SETUP_SQL}
          </pre>
        </div>
      )}
    </div>
  );
}
