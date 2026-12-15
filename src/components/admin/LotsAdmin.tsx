"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DeleteButton } from "./DeleteButton";
import { api } from "@/lib/client";
import type { LotSummary } from "@/lib/lots";
import { Alert, Button, Card, Field, Input, PageTitle } from "../ui";

interface FloorForm { code: string; name: string; rows: number; cols: number; pricePerHour: number }

export function LotsAdmin() {
  const [lots, setLots] = useState<LotSummary[] | null>(null);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [f, setF] = useState({ name: "", address: "", city: "Islamabad", lat: "33.7155", lng: "73.0355", open: "07:00", close: "23:00", is24h: false, amenities: "CCTV, Covered", peakOn: false, peakFrom: "09:00", peakTo: "11:00", peakX: "1.5" });
  const [floors, setFloors] = useState<FloorForm[]>([{ code: "G", name: "Ground", rows: 3, cols: 8, pricePerHour: 60 }]);

  const load = () => api<LotSummary[]>("/api/admin/lots").then(setLots).catch((e) => setMsg({ kind: "error", text: e.message }));
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      const r = await api<{ slots: number }>("/api/admin/lots", {
        body: {
          name: f.name, address: f.address, city: f.city, lat: f.lat, lng: f.lng, open: f.open, close: f.close, is24h: f.is24h,
          amenities: f.amenities.split(",").map((s) => s.trim()).filter(Boolean),
          peak: f.peakOn ? { from: f.peakFrom, to: f.peakTo, multiplier: f.peakX } : null,
          floors,
        },
      });
      setMsg({ kind: "success", text: `Created "${f.name}" with ${r.slots} slots.` });
      setShow(false);
      load();
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }
  const setFloor = (i: number, k: keyof FloorForm, v: string) => setFloors(floors.map((fl, j) => (j === i ? { ...fl, [k]: k === "code" || k === "name" ? v : Number(v) } : fl)));

  return (
    <div className="space-y-4">
      <PageTitle eyebrow="Admin" title="Parking lots" sub="Open a lot to edit slots, block slots for maintenance, or change opening hours. Delete removes a lot with all its slots and bookings." right={<Button onClick={() => setShow(!show)}>{show ? "Close" : "+ New lot"}</Button>} />
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {show && (
        <Card>
          <form onSubmit={create} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="Address"><Input required value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
              <Field label="City"><Input required value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
              <Field label="Latitude"><Input required value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Field>
              <Field label="Longitude"><Input required value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Field>
              <Field label="Amenities (comma separated)"><Input value={f.amenities} onChange={(e) => setF({ ...f, amenities: e.target.value })} /></Field>
              <Field label="Opens"><Input type="time" value={f.open} disabled={f.is24h} onChange={(e) => setF({ ...f, open: e.target.value })} /></Field>
              <Field label="Closes"><Input type="time" value={f.close} disabled={f.is24h} onChange={(e) => setF({ ...f, close: e.target.value })} /></Field>
              <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" checked={f.is24h} onChange={(e) => setF({ ...f, is24h: e.target.checked })} /> Open 24 hours</label>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={f.peakOn} onChange={(e) => setF({ ...f, peakOn: e.target.checked })} /> Peak pricing</label>
              {f.peakOn && <>
                <Field label="From"><Input type="time" value={f.peakFrom} onChange={(e) => setF({ ...f, peakFrom: e.target.value })} /></Field>
                <Field label="To"><Input type="time" value={f.peakTo} onChange={(e) => setF({ ...f, peakTo: e.target.value })} /></Field>
                <Field label="Multiplier"><Input value={f.peakX} onChange={(e) => setF({ ...f, peakX: e.target.value })} className="w-20" /></Field>
              </>}
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Floors <span className="font-normal text-slate-500">(slots are generated as a grid: row A gets 2 disabled bays and 2 EV bays, the last row is for bikes; edit them afterwards)</span></p>
              {floors.map((fl, i) => (
                <div key={i} className="mb-2 grid grid-cols-6 gap-2">
                  <Input placeholder="Code" value={fl.code} onChange={(e) => setFloor(i, "code", e.target.value)} />
                  <Input placeholder="Name" value={fl.name} onChange={(e) => setFloor(i, "name", e.target.value)} className="col-span-2" />
                  <Input type="number" min={1} max={10} title="Rows" value={fl.rows} onChange={(e) => setFloor(i, "rows", e.target.value)} />
                  <Input type="number" min={1} max={20} title="Slots per row" value={fl.cols} onChange={(e) => setFloor(i, "cols", e.target.value)} />
                  <Input type="number" min={0} title="Rs per hour" value={fl.pricePerHour} onChange={(e) => setFloor(i, "pricePerHour", e.target.value)} />
                </div>
              ))}
              <p className="mb-2 text-xs text-slate-500">Columns: code · name · rows · slots per row · Rs/hour</p>
              <Button type="button" variant="secondary" size="sm" onClick={() => setFloors([...floors, { code: `F${floors.length + 1}`, name: `Floor ${floors.length + 1}`, rows: 3, cols: 8, pricePerHour: 60 }])}>+ Add floor</Button>
            </div>
            <Button type="submit">Create lot</Button>
          </form>
        </Card>
      )}
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 eyebrow text-left text-slate-500"><tr><th className="px-4 py-2">Lot</th><th className="px-4 py-2">Hours</th><th className="px-4 py-2">Floors</th><th className="px-4 py-2">Slots</th><th className="px-4 py-2">Free now</th><th /></tr></thead>
          <tbody>
            {(lots ?? []).map((l) => (
              <tr key={l._id} className="border-t border-slate-100">
                <td className="px-4 py-2"><b>{l.name}</b><span className="block text-xs text-slate-500">{l.address}, {l.city}</span></td>
                <td className="px-4 py-2">{l.openingHours.is24h ? "24 h" : `${l.openingHours.open}–${l.openingHours.close}`}</td>
                <td className="px-4 py-2">{l.floors.length}</td>
                <td className="px-4 py-2">{l.totalSlots}</td>
                <td className="px-4 py-2">{l.freeNow}</td>
                <td className="px-4 py-2">
                  <div className="flex items-center justify-end gap-2">
                    <Link href={`/admin/lots/${l._id}`} className="rounded-full bg-ink-900 px-3 py-1 text-[13px] font-semibold text-white hover:bg-ink-700">Manage →</Link>
                    <DeleteButton url={`/api/admin/lots/${l._id}`} noun="parking lot" onDeleted={(r) => { setMsg({ kind: "success", text: `Deleted "${r.label}" with ${r.slots} slots and ${r.bookings} booking(s).` }); load(); }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
