import Link from "next/link";
import { requirePage } from "@/lib/guard";

const tabs = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/lots", label: "Lots & slots" },
  { href: "/admin/reservations", label: "Reservations" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/audit", label: "Audit log" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePage("/admin", "admin");
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className="rounded-md px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-200">{t.label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
