"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DeleteButton } from "./DeleteButton";
import { api, rs } from "@/lib/client";
import { Alert, Button, Input, PageTitle, Select, StatusBadge } from "../ui";

interface Row {
  _id: string; bookingCode: string; kind: string; slotCode: string; plateNumber: string | null; startTime: string; endTime: string; status: string;
  price: { total: number }; user?: { name: string; email: string }; lot?: { name: string }; note?: string;
}
const fmt = (s: string) => new Date(s).toLocaleString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function ReservationsAdmin({ lots }: { lots: { _id: string; name: string }[] }) {
  const [filters, setFilters] = useState({ status: "", lotId: "", kind: "", q: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; rows: Row[]; size: number } | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams({ ...filters, page: String(page) });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    api<{ total: number; rows: Row[]; size: number }>(`/api/admin/reservations?${p}`).then(setData).catch((e) => setMsg({ kind: "error", text: e.message }));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  async function cancel(r: Row) {
    const reason = prompt(`Cancel ${r.bookingCode}? Reason (sent to the driver):`);
    if (reason === null) return;
    try {
      await api(`/api/reservations/${r._id}/cancel`, { body: { reason } });
      setMsg({ kind: "success", text: `${r.bookingCode} cancelled.` });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <div className="space-y-4">
      <PageTitle eyebrow="Admin" title="Reservations" sub={`${data ? `${data.total.toLocaleString()} matching. ` : ""}Cancel keeps a booking in the history and tells the driver; Delete removes it completely.`} />
      <div className="grid gap-2 sm:grid-cols-6">
        <Input placeholder="Code, plate or slot" value={filters.q} onChange={set("q")} />
        <Select value={filters.lotId} onChange={set("lotId")}><option value="">All lots</option>{lots.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}</Select>
        <Select value={filters.status} onChange={set("status")}><option value="">Any status</option>{["confirmed", "checked_in", "completed", "cancelled", "no_show"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</Select>
        <Select value={filters.kind} onChange={set("kind")}><option value="">Bookings + blocks</option><option value="booking">Bookings</option><option value="maintenance">Maintenance blocks</option></Select>
        <Input type="date" value={filters.from} onChange={set("from")} title="From date" />
        <Input type="date" value={filters.to} onChange={set("to")} title="To date" />
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 eyebrow text-left text-slate-500">
            <tr><th className="px-3 py-2">Code</th><th className="px-3 py-2">Lot · slot</th><th className="px-3 py-2">Driver</th><th className="px-3 py-2">Plate</th><th className="px-3 py-2">Time</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Status</th><th /></tr>
          </thead>
          <tbody>
            {(data?.rows ?? []).map((r) => (
              <tr key={r._id} className="border-t border-slate-100">
                <td className="px-3 py-2 font-mono text-xs"><Link href={`/bookings/${r._id}`} className="hover:underline">{r.bookingCode}</Link></td>
                <td className="px-3 py-2">{r.lot?.name} · <b>{r.slotCode}</b></td>
                <td className="px-3 py-2">{r.kind === "maintenance" ? <span className="text-slate-500">{r.note}</span> : <>{r.user?.name}<span className="block text-xs text-slate-500">{r.user?.email}</span></>}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.plateNumber ?? "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap">{fmt(r.startTime)} → {new Date(r.endTime).toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" })}</td>
                <td className="px-3 py-2">{r.kind === "booking" ? rs(r.price.total) : "—"}</td>
                <td className="px-3 py-2"><StatusBadge status={r.status} kind={r.kind} /></td>
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-2">
                    {r.status === "confirmed" && <Button size="sm" variant="secondary" onClick={() => cancel(r)}>Cancel</Button>}
                    <DeleteButton url={`/api/admin/reservations/${r._id}`} noun={r.kind === "maintenance" ? "maintenance block" : "booking"} onDeleted={(x) => { setMsg({ kind: "success", text: `Deleted ${x.label}.` }); load(); }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-end gap-2 text-sm">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</Button>
        <span>Page {page} of {pages}</span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</Button>
      </div>
    </div>
  );
}
