"use client";

import { useCallback, useEffect, useState } from "react";
import { api, rs } from "@/lib/client";
import { Alert, Button, Card, Empty, Input, Select, StatusBadge, cx } from "./ui";

interface Row {
  _id: string; bookingCode: string; slotCode: string; plateNumber: string; startTime: string; endTime: string; status: string;
  checkInAt?: string; price: { total: number }; user?: { name: string; phone?: string }; lot?: { name: string };
}
const t = (s: string) => new Date(s).toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" });
const d = (s: string) => new Date(s).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short" });

export function StaffBoard({ lots }: { lots: { _id: string; name: string }[] }) {
  const [lotId, setLotId] = useState(lots[0]?._id ?? "");
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const load = useCallback(() => {
    if (!lotId) return;
    api<{ rows: Row[] }>(`/api/staff/board?lotId=${lotId}`).then((r) => setRows(r.rows)).catch((e) => setMsg({ kind: "error", text: e.message }));
  }, [lotId]);
  useEffect(() => {
    load();
    const i = setInterval(load, 30_000);
    return () => clearInterval(i);
  }, [load]);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      setFound(await api<Row[]>(`/api/staff/lookup?q=${encodeURIComponent(q)}`));
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }

  async function act(r: Row, action: "check-in" | "check-out") {
    setMsg(null);
    try {
      const res = await api<{ overstay?: number; total?: number; lateMin?: number }>(`/api/reservations/${r._id}/${action}`, { body: {} });
      setMsg({
        kind: "success",
        text: action === "check-in" ? `${r.plateNumber} checked in to ${r.slotCode}.` : `${r.plateNumber} checked out. Total ${rs(res.total ?? 0)}${res.overstay ? ` (incl. ${rs(res.overstay)} for ${res.lateMin} min overstay)` : ""}.`,
      });
      load();
      if (found) setFound(await api<Row[]>(`/api/staff/lookup?q=${encodeURIComponent(q)}`));
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }

  const now = Date.now();
  const parked = rows.filter((r) => r.status === "checked_in");
  const arriving = rows.filter((r) => r.status === "confirmed");
  const done = rows.filter((r) => !["checked_in", "confirmed"].includes(r.status));

  const table = (list: Row[], empty: string) =>
    list.length === 0 ? <Empty>{empty}</Empty> : (
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="eyebrow bg-slate-50 text-left text-slate-500">
            <tr><th className="px-3 py-2">Slot</th><th className="px-3 py-2">Plate</th><th className="px-3 py-2">Driver</th><th className="px-3 py-2">Time</th><th className="px-3 py-2">Code</th><th className="px-3 py-2">Status</th><th className="px-3 py-2" /></tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const overdue = r.status === "checked_in" && new Date(r.endTime).getTime() < now;
              const late = r.status === "confirmed" && new Date(r.startTime).getTime() < now;
              return (
                <tr key={r._id} className={cx("border-t border-slate-100", overdue && "bg-rose-50", late && "bg-amber-50")}>
                  <td className="px-3 py-2.5"><span className="rounded-md bg-ink-900 px-2 py-0.5 font-mono text-xs font-bold text-signal-400">{r.slotCode}</span></td>
                  <td className="px-3 py-2.5"><span className="plate text-xs">{r.plateNumber}</span></td>
                  <td className="px-3 py-2">{r.user?.name}{r.user?.phone && <span className="block text-xs text-slate-500">{r.user.phone}</span>}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{d(r.startTime)} {t(r.startTime)}–{t(r.endTime)}{overdue && <span className="block text-xs font-medium text-rose-700">Overdue</span>}{late && <span className="block text-xs font-medium text-amber-700">Late</span>}</td>
                  <td className="px-3 py-2 font-mono text-xs">{r.bookingCode}</td>
                  <td className="px-3 py-2"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2 text-right">
                    {r.status === "confirmed" && <Button size="sm" onClick={() => act(r, "check-in")}>Check in</Button>}
                    {r.status === "checked_in" && <Button size="sm" variant="secondary" onClick={() => act(r, "check-out")}>Check out</Button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

  return (
    <div className="space-y-6">
      <Card className="asphalt flex flex-wrap items-end gap-3 rounded-3xl border-0 [&_label_span]:text-slate-300">
        {lots.length > 1 && (
          <label className="text-sm">
            <span className="mb-1 block font-medium text-slate-700">Parking lot</span>
            <Select value={lotId} onChange={(e) => setLotId(e.target.value)}>{lots.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}</Select>
          </label>
        )}
        {lots.length === 1 && <div><p className="eyebrow text-signal-400">Your lot</p><p className="font-display text-xl font-bold text-white">{lots[0].name}</p></div>}
        <form onSubmit={search} className="ml-auto flex gap-2">
          <Input placeholder="PK-XXXXXX or plate number" value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} className="w-64 font-mono" />
          <Button type="submit" variant="signal">Find</Button>
        </form>
      </Card>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {found && (
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Search results</h2><button className="text-sm text-slate-500" onClick={() => setFound(null)}>Clear</button></div>
          {table(found, "No booking matches that code or plate.")}
        </section>
      )}
      <section><SectionHead title="Parked now" n={parked.length} dot="bg-signal-500" />{table(parked, "No vehicles parked.")}</section>
      <section><SectionHead title="Arriving today" n={arriving.length} dot="bg-sky-500" />{table(arriving, "No more arrivals today.")}</section>
      <section><SectionHead title="Finished today" n={done.length} dot="bg-slate-400" />{table(done, "Nothing yet.")}</section>
    </div>
  );
}

function SectionHead({ title, n, dot }: { title: string; n: number; dot: string }) {
  return (
    <h2 className="mb-3 flex items-center gap-2.5 text-xl font-bold">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {title}
      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs ring-1 ring-slate-200">{n}</span>
    </h2>
  );
}
