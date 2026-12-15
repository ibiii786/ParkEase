"use client";

import Link from "next/link";
import { useState } from "react";
import { api, rs } from "@/lib/client";
import type { LotSummary } from "@/lib/lots";
import { Alert, Button, Empty } from "./ui";

export function LotsBrowser({ initial }: { initial: LotSummary[] }) {
  const [lots, setLots] = useState(initial);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<"all" | "search" | "near">("all");

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      setLots(await api<LotSummary[]>(`/api/lots${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`));
      setMode(q.trim() ? "search" : "all");
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function nearMe() {
    if (!navigator.geolocation) return setMsg("Your browser can't share location.");
    setBusy(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          setLots(await api<LotSummary[]>(`/api/lots?near=${pos.coords.longitude},${pos.coords.latitude}`));
          setMode("near");
        } catch (err) {
          setMsg((err as Error).message);
        } finally {
          setBusy(false);
        }
      },
      () => {
        setBusy(false);
        setMsg("Location permission was denied. Search by name or area instead.");
      },
    );
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-white p-1.5 shadow-[0_10px_30px_-22px_rgb(14_18_24/0.5)]">
        <form onSubmit={search} className="flex min-w-0 flex-1 items-center gap-2 pl-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-slate-400"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input placeholder="Search by lot name, area or city…" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-slate-400" />
          <Button type="submit" disabled={busy}>Search</Button>
        </form>
        <Button variant="secondary" onClick={nearMe} disabled={busy} className="border-transparent bg-slate-100 hover:border-transparent hover:bg-slate-200">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
          Nearest to me
        </Button>
      </div>
      {msg && <div className="mb-4"><Alert>{msg}</Alert></div>}
      {mode === "near" && <p className="mb-4 font-mono text-xs text-slate-500">SORTED BY DISTANCE · MongoDB $geoNear</p>}
      {mode === "search" && <p className="mb-4 font-mono text-xs text-slate-500">TEXT SEARCH · MongoDB $text index</p>}
      {lots.length === 0 ? (
        <Empty>No parking lots found.</Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {lots.map((l, i) => {
            const pct = l.totalSlots ? l.freeNow / l.totalSlots : 0;
            const level = pct > 0.4 ? "Plenty of space" : pct > 0.1 ? "Filling up" : l.freeNow > 0 ? "Almost full" : "Full";
            return (
              <Link
                key={l._id}
                href={`/lots/${l._id}`}
                style={{ animationDelay: `${i * 70}ms` }}
                className="card-lift group relative flex animate-rise flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white"
              >
                <div className="asphalt relative px-5 pb-5 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#1d4ed8] font-display text-2xl font-extrabold text-white ring-2 ring-white/80">P</span>
                    <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                      <span className={`h-1.5 w-1.5 rounded-full ${pct > 0.1 ? "bg-emerald-400" : l.freeNow > 0 ? "bg-signal-400" : "bg-rose-500"}`} />
                      {l.distanceKm !== undefined ? `${l.distanceKm} km · ` : ""}{level}
                    </span>
                  </div>
                  <h3 className="mt-4 text-xl font-bold text-white">{l.name}</h3>
                  <p className="mt-0.5 text-sm text-slate-400">{l.address}, {l.city}</p>
                  {/* bay meter: one tick per bay */}
                  <div className="mt-4 flex h-3 gap-[2px]">
                    {Array.from({ length: Math.min(l.totalSlots, 40) }).map((_, k) => (
                      <span key={k} className={`flex-1 rounded-[1px] ${k < Math.round(pct * Math.min(l.totalSlots, 40)) ? "bg-emerald-400" : "bg-white/15"}`} />
                    ))}
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-end justify-between">
                    <p className="font-display text-4xl font-extrabold leading-none text-ink-900">{l.freeNow}<span className="ml-1 font-sans text-sm font-medium text-slate-500">/ {l.totalSlots} free</span></p>
                    {l.minPrice !== null && <span className="rounded-lg bg-signal-400 px-2.5 py-1 text-sm font-bold text-ink-900">from {rs(l.minPrice)}<span className="font-medium">/h</span></span>}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{l.openingHours.is24h ? "Open 24 hours" : `Open ${l.openingHours.open}–${l.openingHours.close}`} · {l.floors.length} floor{l.floors.length > 1 ? "s" : ""}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {l.amenities.map((a) => <span key={a} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] text-slate-600">{a}</span>)}
                  </div>
                  <span className="mt-auto flex items-center justify-between pt-5 text-sm font-semibold text-ink-900">
                    View bay map
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 transition group-hover:translate-x-1 group-hover:bg-ink-900 group-hover:text-signal-400">→</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
