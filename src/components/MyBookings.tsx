"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, rs } from "@/lib/client";
import { Alert, Button, Card, Empty, Select, StatusBadge, cx } from "./ui";

interface Booking {
  _id: string; bookingCode: string; slotCode: string; plateNumber: string; startTime: string; endTime: string; status: string;
  price: { total: number }; lot?: { name: string; address: string };
}

const tz = { timeZone: "Asia/Karachi" } as const;
const when = (b: Booking) =>
  `${new Date(b.startTime).toLocaleDateString("en-PK", { ...tz, weekday: "short", day: "numeric", month: "short" })}, ${new Date(b.startTime).toLocaleTimeString("en-PK", { ...tz, hour: "numeric", minute: "2-digit" })} – ${new Date(b.endTime).toLocaleTimeString("en-PK", { ...tz, hour: "numeric", minute: "2-digit" })}`;

export function MyBookings() {
  const [list, setList] = useState<Booking[] | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [extending, setExtending] = useState<string | null>(null);
  const [extendBy, setExtendBy] = useState(30);

  const [now, setNow] = useState(0);
  const load = () =>
    api<Booking[]>("/api/reservations")
      .then((d) => { setList(d); setNow(Date.now()); })
      .catch((e) => setMsg({ kind: "error", text: e.message }));
  useEffect(() => { load(); }, []);

  const upcoming = (list ?? []).filter((b) => ["confirmed", "checked_in"].includes(b.status)).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const past = (list ?? []).filter((b) => !["confirmed", "checked_in"].includes(b.status));
  const shown = tab === "upcoming" ? upcoming : past;

  async function cancel(b: Booking) {
    if (!confirm(`Cancel booking ${b.bookingCode}?`)) return;
    try {
      await api(`/api/reservations/${b._id}/cancel`, { body: {} });
      setMsg({ kind: "success", text: `Booking ${b.bookingCode} cancelled.` });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }
  async function extend(b: Booking) {
    try {
      const end = new Date(new Date(b.endTime).getTime() + extendBy * 60_000).toISOString();
      const r = await api<{ price: number }>(`/api/reservations/${b._id}/extend`, { body: { end } });
      setMsg({ kind: "success", text: `Extended by ${extendBy} minutes. New total ${rs(r.price)}.` });
      setExtending(null);
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg bg-slate-200 p-1 w-fit">
        {(["upcoming", "past"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cx("rounded-md px-4 py-1.5 text-sm capitalize", tab === t ? "bg-white font-medium shadow-sm" : "text-slate-600")}>
            {t} ({t === "upcoming" ? upcoming.length : past.length})
          </button>
        ))}
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {list === null ? <p className="text-sm text-slate-500">Loading…</p> : shown.length === 0 ? (
        <Empty>{tab === "upcoming" ? <>No upcoming bookings. <Link className="text-emerald-700 underline" href="/">Find parking</Link></> : "No past bookings yet."}</Empty>
      ) : (
        shown.map((b) => {
          const started = new Date(b.startTime).getTime() <= now;
          return (
            <Card key={b._id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{b.lot?.name}</p>
                  <StatusBadge status={b.status} />
                </div>
                <p className="text-sm text-slate-700">{when(b)}</p>
                <p className="text-xs text-slate-500">Slot <b>{b.slotCode}</b> · {b.plateNumber} · <span className="font-mono">{b.bookingCode}</span> · {rs(b.price.total)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/bookings/${b._id}`} className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm hover:bg-slate-50">{tab === "upcoming" ? "Show pass" : "Details"}</Link>
                {tab === "upcoming" && (
                  extending === b._id ? (
                    <>
                      <Select value={extendBy} onChange={(e) => setExtendBy(Number(e.target.value))} className="w-28 py-1">
                        {[15, 30, 60, 90, 120].map((m) => <option key={m} value={m}>+{m} min</option>)}
                      </Select>
                      <Button size="sm" onClick={() => extend(b)}>Extend</Button>
                      <Button size="sm" variant="ghost" onClick={() => setExtending(null)}>×</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setExtending(b._id)}>Extend</Button>
                  )
                )}
                {tab === "upcoming" && b.status === "confirmed" && !started && <Button size="sm" variant="danger" onClick={() => cancel(b)}>Cancel</Button>}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
