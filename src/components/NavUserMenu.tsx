"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";

interface Notif { _id: string; message: string; read: boolean; createdAt: string }

export function NavUserMenu({ name, role, links }: { name: string; role: string; links: { href: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<"none" | "bell" | "menu">("none");
  const [notifs, setNotifs] = useState<{ items: Notif[]; unread: number }>({ items: [], unread: 0 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => api<{ items: Notif[]; unread: number }>("/api/notifications").then(setNotifs).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen("none"); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  async function openBell() {
    setOpen(open === "bell" ? "none" : "bell");
    if (notifs.unread) {
      await api("/api/notifications", { method: "PATCH" }).catch(() => {});
      setNotifs((n) => ({ ...n, unread: 0 }));
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div ref={ref} className="relative flex items-center gap-1">
      <button onClick={openBell} className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {notifs.unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">{notifs.unread}</span>}
      </button>
      <button onClick={() => setOpen(open === "menu" ? "none" : "menu")} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-100">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-white">{name.slice(0, 1).toUpperCase()}</span>
        <span className="hidden text-slate-700 md:inline">{name}</span>
      </button>

      {open === "bell" && (
        <div className="absolute right-0 top-11 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Notifications</p>
          {notifs.items.length === 0 && <p className="px-2 py-4 text-sm text-slate-500">Nothing yet.</p>}
          <ul className="max-h-80 overflow-y-auto">
            {notifs.items.map((n) => (
              <li key={n._id} className="rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <p>{n.message}</p>
                <p className="mt-0.5 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open === "menu" && (
        <div className="absolute right-0 top-11 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          <p className="px-2 py-1 text-sm font-medium text-slate-900">{name}</p>
          <p className="px-2 pb-2 text-xs capitalize text-slate-500">{role}</p>
          <div className="border-t border-slate-100 pt-1 sm:hidden">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen("none")} className="block rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100">{l.label}</Link>
            ))}
          </div>
          <button onClick={logout} className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-sm text-rose-700 hover:bg-rose-50">Log out</button>
        </div>
      )}
    </div>
  );
}
