"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DeleteButton } from "./DeleteButton";
import { api, pkDateKey, pkIso } from "@/lib/client";
import { Alert, Button, Card, Field, Input, PageTitle, Select, cx } from "../ui";
import { SlotGrid, type GridSlot } from "../SlotGrid";

interface Lot {
  _id: string; name: string; address: string; city: string; isActive: boolean;
  openingHours: { open: string; close: string; is24h: boolean };
  floors: { code: string; name: string }[];
  peak: { from: string; to: string; multiplier: number } | null;
}

export function LotEditor({ id }: { id: string }) {
  const router = useRouter();
  const [lot, setLot] = useState<Lot | null>(null);
  const [slots, setSlots] = useState<GridSlot[]>([]);
  const [floor, setFloor] = useState<string>("");
  const [sel, setSel] = useState<GridSlot | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [edit, setEdit] = useState({ type: "car", pricePerHour: 0, status: "active" });
  const [mt, setMt] = useState({ date: pkDateKey(0), from: "10:00", to: "12:00", note: "", force: false });
  const [settings, setSettings] = useState({ open: "", close: "", is24h: false, isActive: true });

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);
  useEffect(() => {
    api<{ lot: Lot; slots: GridSlot[] }>(`/api/admin/lots/${id}`)
      .then((d) => {
        setLot(d.lot);
        setSlots(d.slots);
        setFloor((f) => f || d.lot.floors[0]?.code);
        setSettings({ open: d.lot.openingHours.open, close: d.lot.openingHours.close, is24h: d.lot.openingHours.is24h, isActive: d.lot.isActive });
        setSel((s) => (s ? (d.slots.find((x) => x._id === s._id) ?? null) : null));
      })
      .catch((e: Error) => setMsg({ kind: "error", text: e.message }));
  }, [id, version]);

  function pick(s: GridSlot) {
    setSel(s);
    setEdit({ type: s.type, pricePerHour: s.pricePerHour, status: s.status ?? "active" });
    setMsg(null);
  }

  async function saveSlot() {
    if (!sel) return;
    try {
      await api(`/api/admin/slots/${sel._id}`, { method: "PATCH", body: edit });
      setMsg({ kind: "success", text: `Saved ${sel.code}.` });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }

  async function block(e: React.FormEvent) {
    e.preventDefault();
    if (!sel) return;
    try {
      await api("/api/admin/maintenance", { body: { slotId: sel._id, start: pkIso(mt.date, mt.from), end: pkIso(mt.date, mt.to), note: mt.note, force: mt.force } });
      setMsg({ kind: "success", text: `${sel.code} blocked on ${mt.date} ${mt.from}–${mt.to}.${mt.force ? " Affected drivers were notified." : ""}` });
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api(`/api/admin/lots/${id}`, { method: "PATCH", body: settings });
      setMsg({ kind: "success", text: "Lot settings saved." });
      load();
    } catch (err) {
      setMsg({ kind: "error", text: (err as Error).message });
    }
  }

  if (!lot) return <p className="text-sm text-slate-500">{msg?.text ?? "Loading…"}</p>;

  return (
    <div className="space-y-6">
      <Link href="/admin/lots" className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-white">← All lots</Link>
      <PageTitle eyebrow="Admin" title={lot.name} sub={`${lot.address}, ${lot.city}`} right={<Link href={`/lots/${lot._id}`} className="rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white hover:bg-ink-700">View as driver →</Link>} />
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          <div className="flex gap-1 rounded-lg bg-slate-200 p-1 w-fit">
            {lot.floors.map((f) => (
              <button key={f.code} onClick={() => setFloor(f.code)} className={cx("rounded-md px-3 py-1.5 text-sm", floor === f.code ? "bg-white font-medium shadow-sm" : "text-slate-600")}>{f.name}</button>
            ))}
          </div>
          <SlotGrid slots={slots.filter((s) => s.floor === floor)} selectedId={sel?._id} onSelect={pick} stateOf={(s) => (s.status === "maintenance" ? "maintenance" : "free")} />
          <p className="text-xs text-slate-500">Click a slot to change its type, price or status, block it for maintenance for a time range, or delete it.</p>

          <Card>
            <h2 className="mb-3 font-semibold">Lot settings</h2>
            <form onSubmit={saveSettings} className="flex flex-wrap items-end gap-3">
              <Field label="Opens"><Input type="time" value={settings.open} disabled={settings.is24h} onChange={(e) => setSettings({ ...settings, open: e.target.value })} /></Field>
              <Field label="Closes"><Input type="time" value={settings.close} disabled={settings.is24h} onChange={(e) => setSettings({ ...settings, close: e.target.value })} /></Field>
              <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={settings.is24h} onChange={(e) => setSettings({ ...settings, is24h: e.target.checked })} /> 24 hours</label>
              <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={settings.isActive} onChange={(e) => setSettings({ ...settings, isActive: e.target.checked })} /> Visible to drivers</label>
              <Button type="submit">Save</Button>
            </form>
          </Card>

          <Card className="border-rose-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-rose-700">Delete this parking lot</h2>
                <p className="text-sm text-slate-600">Removes the lot, all {slots.length} slots and every booking made here. To hide it temporarily, untick &quot;Visible to drivers&quot; instead.</p>
              </div>
              <DeleteButton url={`/api/admin/lots/${id}`} noun="parking lot" label="Delete lot" size="md" onDeleted={() => { router.push("/admin/lots"); router.refresh(); }} />
            </div>
          </Card>
        </div>

        <Card className="h-fit space-y-5 lg:sticky lg:top-20">
          {!sel ? <p className="text-sm text-slate-600">Select a slot.</p> : (
            <>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">Slot</p>
                <p className="text-xl font-semibold">{sel.code}</p>
              </div>
              <div className="space-y-3">
                <Field label="Type">
                  <Select value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>
                    {["car", "ev", "bike", "disabled", "vip"].map((t) => <option key={t} value={t}>{t}</option>)}
                  </Select>
                </Field>
                <Field label="Price per hour (Rs)"><Input type="number" min={0} value={edit.pricePerHour} onChange={(e) => setEdit({ ...edit, pricePerHour: Number(e.target.value) })} /></Field>
                <Field label="Status" hint="Out of service hides the slot from all bookings until you turn it back on.">
                  <Select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                    <option value="active">Active</option><option value="maintenance">Out of service</option>
                  </Select>
                </Field>
                <Button onClick={saveSlot} className="w-full">Save slot</Button>
                <DeleteButton
                  url={`/api/admin/slots/${sel._id}`}
                  noun="slot"
                  label={`Delete slot ${sel.code}`}
                  size="md"
                  className="w-full"
                  onDeleted={(r) => { setSel(null); setMsg({ kind: "success", text: `Deleted slot ${r.label} and its ${r.bookings} booking(s).` }); load(); }}
                />
              </div>
              <form onSubmit={block} className="space-y-3 border-t border-slate-100 pt-4">
                <p className="text-sm font-semibold">Block for maintenance</p>
                <Field label="Date"><Input type="date" value={mt.date} onChange={(e) => setMt({ ...mt, date: e.target.value })} /></Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="From"><Input type="time" step={900} value={mt.from} onChange={(e) => setMt({ ...mt, from: e.target.value })} /></Field>
                  <Field label="To"><Input type="time" step={900} value={mt.to} onChange={(e) => setMt({ ...mt, to: e.target.value })} /></Field>
                </div>
                <Field label="Reason"><Input value={mt.note} placeholder="Line painting" onChange={(e) => setMt({ ...mt, note: e.target.value })} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mt.force} onChange={(e) => setMt({ ...mt, force: e.target.checked })} /> Cancel affected bookings</label>
                <Button type="submit" variant="secondary" className="w-full">Block slot</Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
