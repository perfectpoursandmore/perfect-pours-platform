import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { RoleShell } from "@/components/RoleShell";
import { GlobalSearch } from "@/components/GlobalSearch";
import { NewMenu } from "@/components/NewMenu";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  // Belt-and-suspenders: middleware already redirects non-admins away from
  // /admin, but every server-rendered area re-checks the role directly
  // against `profiles` so nothing here ever depends on the URL alone.
  if (!user || user.role !== "admin") {
    redirect("/login");
  }

  // Surfaced everywhere in the admin area (not just the QuickBooks settings
  // page) so a broken connection doesn't go unnoticed for days — it means
  // invoices have quietly stopped going out.
  const supabase = createClient();
  const { data: qbo } = await supabase
    .from("qbo_connections")
    .select("needs_reconnect")
    .eq("id", true)
    .single();
  const qboNeedsReconnect = Boolean(qbo?.needs_reconnect);

  return (
    <RoleShell
      areaLabel="Admin"
      userName={user.fullName}
      // Kept short on purpose. Pages used less often live one tap inside these:
      // Leads under Clients; Availability + Payouts on Staff; Services and
      // both template pages under Settings; the full event list on Calendar.
      navItems={[
        { label: "Today", href: "/admin" },
        // Faith's own page (home + life). Lives in the admin area, so staff
        // never see it, and each item belongs to the login that wrote it.
        { label: "Personal Dashboard", href: "/admin/personal" },
        { label: "Calendar", href: "/admin/calendar" },
        { label: "Clients", href: "/admin/clients" },
        { label: "Staff", href: "/admin/staff" },
        { label: "Settings", href: "/admin/settings" },
      ]}
      topAction={
        <NewMenu
          items={[
            { label: "New booking", href: "/admin/calendar?quickadd=1" },
            { label: "Paste a client text", href: "/admin#inbox" },
            { label: "Add a to-do", href: "/admin#todo" },
          ]}
        />
      }
    >
      <GlobalSearch />
      {qboNeedsReconnect && (
        <a
          href="/admin/settings/quickbooks"
          style={{
            display: "block",
            marginBottom: "1.5rem",
            padding: "0.75rem 1rem",
            borderRadius: 8,
            background: "var(--color-soft)",
            border: "1px solid var(--color-border-strong)",
            color: "var(--color-danger)",
            fontSize: "0.9rem",
            textDecoration: "none",
          }}
        >
          ⚠ QuickBooks needs to be reconnected — invoices can&apos;t send until you do. Click here to reconnect.
        </a>
      )}
      {children}
    </RoleShell>
  );
}
