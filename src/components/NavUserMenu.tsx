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
      <button onClick={openBell} className="relative grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100" aria-label="Notifications">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {notifs.unread > 0 && <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-signal-400 text-ink-900 ring-2 ring-white px-1 text-[10px] font-bold">{notifs.unread}</span>}
      </button>
      <button onClick={() => setOpen(open === "menu" ? "none" : "menu")} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm hover:bg-slate-100">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink-900 font-display text-sm font-bold text-signal-400">{name.slice(0, 1).toUpperCase()}</span>
        <span className="hidden leading-tight md:block"><span className="block text-left font-medium text-ink-900">{name.split(" ")[0]}</span><span className="block text-left text-[11px] capitalize text-slate-500">{role}</span></span>
      </button>

      {open === "bell" && (
        <div className="absolute right-0 top-12 w-80 animate-rise rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_24px_60px_-20px_rgb(14_18_24/0.45)]">
          <p className="eyebrow px-2 py-1.5 text-slate-500">Notifications</p>
          {notifs.items.length === 0 && <p className="px-2 py-4 text-sm text-slate-500">Nothing yet.</p>}
          <ul className="max-h-80 overflow-y-auto">
            {notifs.items.map((n) => (
              <li key={n._id} className="rounded-xl border-l-2 border-signal-400 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <p>{n.message}</p>
                <p className="mt-0.5 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open === "menu" && (
        <div className="absolute right-0 top-12 w-60 animate-rise rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_24px_60px_-20px_rgb(14_18_24/0.45)]">
          <p className="px-2 py-1 text-sm font-medium text-slate-900">{name}</p>
          <p className="px-2 pb-2 text-xs capitalize text-slate-500">{role}</p>
          <div className="border-t border-slate-100 pt-1 md:hidden">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen("none")} className="block rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100">{l.label}</Link>
            ))}
          </div>
          <button onClick={logout} className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-sm text-rose-700 hover:bg-rose-50">Log out</button>
        </div>
      )}
    </div>
  );
}
