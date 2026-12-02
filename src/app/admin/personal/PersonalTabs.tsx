"use client";

import { usePathname } from "next/navigation";

const TABS = [
  { label: "Today", href: "/admin/personal" },
  { label: "Week", href: "/admin/personal/week" },
  { label: "Month", href: "/admin/personal/month" },
  { label: "Home jobs", href: "/admin/personal/home" },
  { label: "Habits", href: "/admin/personal/habits" },
  { label: "Coming up", href: "/admin/personal/coming-up" },
  { label: "Money", href: "/admin/personal/money" },
  { label: "Brain dump", href: "/admin/personal/notes" },
];

/** The personal pages, as one row of pills, so the side menu stays one item. */
export function PersonalTabs() {
  const path = usePathname() ?? "";
  return (
    <nav className="pp-tabs" aria-label="Personal pages">
      {TABS.map((t) => (
        <a key={t.href} href={t.href} className={path === t.href ? "active" : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}
