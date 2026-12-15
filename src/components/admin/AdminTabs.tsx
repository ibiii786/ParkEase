"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui";

const tabs = [
  { href: "/admin", label: "Dashboard", icon: "◧" },
  { href: "/admin/lots", label: "Lots & slots", icon: "▦" },
  { href: "/admin/reservations", label: "Reservations", icon: "☰" },
  { href: "/admin/users", label: "Users", icon: "◉" },
  { href: "/admin/audit", label: "Audit log", icon: "⌁" },
  { href: "/admin/test-data", label: "Test data", icon: "⌫" },
];

export function AdminTabs() {
  const path = usePathname();
  const active = (h: string) => (h === "/admin" ? path === "/admin" : path.startsWith(h));
  return (
    <div className="asphalt flex flex-wrap items-center gap-3 rounded-3xl p-2 pl-5">
      <p className="eyebrow mr-2 text-signal-400">Admin console</p>
      <nav className="flex flex-wrap gap-1">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={cx("flex items-center gap-2 rounded-full px-4 py-2 text-sm transition", active(t.href) ? "bg-signal-400 font-semibold text-ink-900" : "text-slate-300 hover:bg-white/10 hover:text-white")}
          >
            <span className="opacity-70">{t.icon}</span>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
