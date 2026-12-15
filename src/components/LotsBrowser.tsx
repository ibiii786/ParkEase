"use client";

import Link from "next/link";
import { useState } from "react";
import { api, rs } from "@/lib/client";
import type { LotSummary } from "@/lib/lots";
import { Alert, Button, Empty, Input } from "./ui";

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
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form onSubmit={search} className="flex flex-1 gap-2">
          <Input placeholder="Search by lot name, area or city…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" />
          <Button type="submit" disabled={busy}>Search</Button>
        </form>
        <Button variant="secondary" onClick={nearMe} disabled={busy}>📍 Nearest to me</Button>
      </div>
      {msg && <div className="mb-4"><Alert>{msg}</Alert></div>}
      {mode === "near" && <p className="mb-3 text-sm text-slate-600">Sorted by distance from you (MongoDB $geoNear).</p>}
      {lots.length === 0 ? (
        <Empty>No parking lots found.</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lots.map((l) => (
            <Link key={l._id} href={`/lots/${l._id}`} className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-400 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-slate-900 group-hover:text-emerald-700">{l.name}</h3>
                {l.distanceKm !== undefined && <span className="shrink-0 text-xs text-slate-500">{l.distanceKm} km</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">{l.address}, {l.city}</p>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className={`text-2xl font-semibold ${l.freeNow > 0 ? "text-emerald-600" : "text-rose-600"}`}>{l.freeNow}<span className="text-sm font-normal text-slate-500"> / {l.totalSlots} free now</span></p>
                  <p className="text-xs text-slate-500">{l.openingHours.is24h ? "Open 24 hours" : `${l.openingHours.open}–${l.openingHours.close}`} · {l.floors.length} floor{l.floors.length > 1 ? "s" : ""}</p>
                </div>
                {l.minPrice !== null && <p className="text-sm text-slate-700">from <b>{rs(l.minPrice)}</b>/h</p>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {l.amenities.map((a) => <span key={a} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{a}</span>)}
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
