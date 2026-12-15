"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ALLOWED_SLOTS, type VehicleType } from "@/lib/config";
import { api, ClientApiError, minToHhmm, pkDateKey, pkIso, pkNowMinutes, rs } from "@/lib/client";
import { Alert, Button, Card, Field, Select, cx } from "./ui";
import { Legend, SlotGrid, STATE_STYLE, TYPE_ICON, type GridSlot } from "./SlotGrid";

interface Lot {
  _id: string;
  name: string;
  address: string;
  city: string;
  openingHours: { open: string; close: string; is24h: boolean };
  floors: { code: string; name: string }[];
  amenities: string[];
  peak?: { from: string; to: string; multiplier: number } | null;
}
interface Vehicle { _id: string; plateNumber: string; type: VehicleType; make?: string }
interface Rules { STEP_MIN: number; MIN_DURATION_MIN: number; MAX_DURATION_MIN: number; MAX_ADVANCE_DAYS: number; HOLD_MIN: number }
interface Busy { start: string; end: string; kind: string; status: string }

const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const fmtDur = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

export function LotBooking({ lot, vehicles, user, rules }: { lot: Lot; vehicles: Vehicle[]; user: { name: string; role: string } | null; rules: Rules }) {
  const router = useRouter();
  const openMin = lot.openingHours.is24h ? 0 : toMin(lot.openingHours.open);
  const closeMin = lot.openingHours.is24h ? 24 * 60 : toMin(lot.openingHours.close);

  // ---------- time window
  const startOptions = useCallback(
    (date: string) => {
      const out: number[] = [];
      const earliest = date === pkDateKey(0) ? Math.ceil((pkNowMinutes() + 1) / rules.STEP_MIN) * rules.STEP_MIN : 0;
      for (let m = Math.max(openMin, earliest); m <= closeMin - rules.MIN_DURATION_MIN; m += rules.STEP_MIN) out.push(m);
      return out;
    },
    [openMin, closeMin, rules],
  );
  const dates = useMemo(() => Array.from({ length: rules.MAX_ADVANCE_DAYS + 1 }, (_, i) => pkDateKey(i)).filter((d) => startOptions(d).length > 0), [rules, startOptions]);
  const [date, setDate] = useState(dates[0]);
  const starts = useMemo(() => startOptions(date), [date, startOptions]);
  const [start, setStart] = useState<number>(starts[0] ?? openMin);
  const maxDur = Math.min(rules.MAX_DURATION_MIN, lot.openingHours.is24h ? rules.MAX_DURATION_MIN : closeMin - start);
  const durations = useMemo(() => {
    const out: number[] = [];
    for (let m = rules.MIN_DURATION_MIN; m <= maxDur; m += m < 120 ? 15 : 30) out.push(m);
    return out;
  }, [maxDur, rules]);
  const [duration, setDuration] = useState(120);
  const dur = durations.includes(duration) ? duration : (durations.filter((d) => d <= duration).pop() ?? durations[0]);

  const startIso = pkIso(date, minToHhmm(start));
  const endIso = new Date(new Date(startIso).getTime() + dur * 60_000).toISOString();

  // ---------- data
  const [vehicleId, setVehicleId] = useState(vehicles[0]?._id ?? "");
  const vehicle = vehicles.find((v) => v._id === vehicleId);
  const [floor, setFloor] = useState(lot.floors[0]?.code);
  const [slots, setSlots] = useState<GridSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<GridSlot | null>(null);
  const [hold, setHold] = useState<{ expiresAt: string; price: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [timeline, setTimeline] = useState<Busy[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<{ slotId: string; code: string; floor: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canBook = user && (user.role === "driver" || user.role === "admin");
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    () =>
      api<GridSlot[]>(`/api/lots/${lot._id}/availability?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}`)
        .then((data) => {
          setSlots(data);
          setSelected((sel) => (sel ? (data.find((s) => s._id === sel._id) ?? null) : null));
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false)),
    [lot._id, startIso, endIso],
  );

  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load]);

  /** Changing the time window drops the selection and releases the hold. */
  function changeWindow(apply: () => void) {
    if (hold) api("/api/holds", { method: "DELETE" }).catch(() => {});
    setHold(null);
    setSelected(null);
    setSuggestion(null);
    setError(null);
    setLoading(true);
    apply();
  }

  useEffect(() => {
    if (!hold) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > new Date(hold.expiresAt).getTime()) {
        setHold(null);
        setError("Your hold expired. Select the slot again to continue.");
      }
    }, 1000);
    return () => clearInterval(t);
  }, [hold]);

  const allowed = vehicle ? ALLOWED_SLOTS[vehicle.type] : null;
  const floorSlots = slots.filter((s) => s.floor === floor);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of slots) c[s.floor] = (c[s.floor] ?? 0) + (s.state === "free" && (!allowed || allowed.includes(s.type as never)) ? 1 : 0);
    return c;
  }, [slots, allowed]);

  async function select(s: GridSlot) {
    // on phones the panel sits below the map, so bring it into view
    if (typeof window !== "undefined" && window.innerWidth < 1024) setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    setError(null);
    setSuggestion(null);
    setSelected(s);
    setHold(null);
    api<{ busy: Busy[] }>(`/api/slots/${s._id}/timeline?date=${date}`).then((d) => setTimeline(d.busy)).catch(() => setTimeline([]));
    if (s.state !== "free" || !canBook || !vehicle) return;
    if (allowed && !allowed.includes(s.type as never)) return;
    try {
      const h = await api<{ expiresAt: string; price: number }>("/api/holds", { body: { slotId: s._id, start: startIso, end: endIso } });
      setHold(h);
      setNow(Date.now());
    } catch (e) {
      setError((e as Error).message);
      load();
    }
  }

  async function confirm() {
    if (!selected || !vehicle) return;
    setSubmitting(true);
    setError(null);
    setSuggestion(null);
    try {
      const r = await api<{ _id: string }>("/api/reservations", { body: { slotId: selected._id, vehicleId: vehicle._id, start: startIso, end: endIso } });
      router.push(`/bookings/${r._id}?new=1`);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ClientApiError && e.data.suggestion) setSuggestion(e.data.suggestion as never);
      setHold(null);
      load();
    } finally {
      setSubmitting(false);
    }
  }

  function takeSuggestion() {
    if (!suggestion) return;
    const s = slots.find((x) => x._id === suggestion.slotId);
    setFloor(suggestion.floor);
    if (s) select({ ...s, state: "free" });
  }

  const holdLeft = hold ? Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - now) / 1000)) : 0;
  const typeOk = selected && (!allowed || allowed.includes(selected.type as never));

  return (
    <div className="space-y-6">
      <div className="animate-rise">
        <Link href="/" className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-white">← All parking lots</Link>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#1d4ed8] font-display text-3xl font-extrabold text-white shadow-lg ring-4 ring-white">P</span>
          <div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">{lot.name}</h1>
            <p className="text-sm text-slate-600">{lot.address}, {lot.city}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white px-3 py-1 font-medium ring-1 ring-slate-200">🕒 {lot.openingHours.is24h ? "Open 24 hours" : `Open ${lot.openingHours.open}–${lot.openingHours.close}`}</span>
          {lot.peak && <span className="rounded-full bg-signal-100 px-3 py-1 font-medium text-signal-700 ring-1 ring-signal-200">Peak {lot.peak.from}–{lot.peak.to} · ×{lot.peak.multiplier}</span>}
          {lot.amenities.map((a) => <span key={a} className="rounded-full bg-white px-3 py-1 text-slate-600 ring-1 ring-slate-200">{a}</span>)}
        </div>
      </div>

      <Card className="grid gap-4 rounded-3xl p-4 sm:grid-cols-4 sm:p-5">
        <Field label="Date">
          <Select value={date} onChange={(e) => { const v = e.target.value; changeWindow(() => { setDate(v); const o = startOptions(v); if (!o.includes(start)) setStart(o[0]); }); }}>
            {dates.map((d) => (
              <option key={d} value={d}>{d === pkDateKey(0) ? "Today" : d === pkDateKey(1) ? "Tomorrow" : new Date(`${d}T12:00:00+05:00`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</option>
            ))}
          </Select>
        </Field>
        <Field label="Arrive at">
          <Select value={start} onChange={(e) => { const v = Number(e.target.value); changeWindow(() => setStart(v)); }}>
            {starts.map((m) => <option key={m} value={m}>{minToHhmm(m)}</option>)}
          </Select>
        </Field>
        <Field label="For" hint={`Leave by ${minToHhmm((start + dur) % (24 * 60))}${start + dur >= 24 * 60 ? " (next day)" : ""}`}>
          <Select value={dur} onChange={(e) => { const v = Number(e.target.value); changeWindow(() => setDuration(v)); }}>
            {durations.map((m) => <option key={m} value={m}>{fmtDur(m)}</option>)}
          </Select>
        </Field>
        <Field label="Vehicle">
          {canBook ? (
            vehicles.length ? (
              <Select value={vehicleId} onChange={(e) => { const v = e.target.value; changeWindow(() => setVehicleId(v)); }}>
                {vehicles.map((v) => <option key={v._id} value={v._id}>{v.plateNumber} ({v.type})</option>)}
              </Select>
            ) : (
              <Link href="/vehicles" className="block rounded-xl border-2 border-dashed border-signal-500 bg-signal-50 px-3 py-2 text-sm font-semibold text-ink-900">+ Add a vehicle first</Link>
            )
          ) : (
            <p className="py-2 text-sm text-slate-500">{user ? "Staff can't book." : <><Link className="link" href={`/login?next=/lots/${lot._id}`}>Log in</Link> to book</>}</p>
          )}
        </Field>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
              {lot.floors.map((f) => (
                <button key={f.code} onClick={() => setFloor(f.code)} className={cx("flex items-center gap-2 rounded-full px-4 py-1.5 text-sm transition", floor === f.code ? "bg-ink-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100")}>
                  {f.name}
                  <span className={cx("rounded-full px-1.5 text-[11px] font-bold", floor === f.code ? "bg-emerald-400 text-ink-900" : "bg-emerald-100 text-emerald-800")}>{counts[f.code] ?? 0}</span>
                </button>
              ))}
            </div>
            <span className={cx("flex items-center gap-1.5 font-mono text-[11px] text-slate-500", !loading && "opacity-60")}>
              <span className={cx("h-1.5 w-1.5 rounded-full", loading ? "animate-pulse bg-signal-500" : "bg-emerald-500")} />
              {loading ? "UPDATING" : "LIVE · refreshes every 20s"}
            </span>
          </div>
          <SlotGrid slots={floorSlots} selectedId={selected?._id} onSelect={select} isDimmed={(s) => !!allowed && !allowed.includes(s.type as never)} />
          <Legend states={["free", "reserved", "occupied", "mine", "held", "blocked", "maintenance"]} />
          {allowed && <p className="text-xs text-slate-500">Faded slots don&apos;t fit a {vehicle?.type}.</p>}
        </div>

        <div ref={panelRef} className="scroll-mt-24">
        <Card className="h-fit space-y-4 overflow-hidden rounded-3xl p-0 lg:sticky lg:top-24">
          <div className="asphalt px-5 py-4"><p className="eyebrow text-signal-400">Your booking</p><p className="mt-1 font-display text-lg font-bold">{minToHhmm(start)} – {minToHhmm((start + dur) % 1440)} · {fmtDur(dur)}</p></div>
          <div className="space-y-4 px-5 pb-5">
          {!selected ? (
            <div className="py-4 text-center"><div className="mx-auto mb-3 grid h-16 w-12 place-items-center rounded-md border-2 border-dashed border-emerald-500"><span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_2px_rgb(21_173_108/0.5)]" /></div><p className="text-sm text-slate-600">Tap a bay with a <span className="font-semibold text-emerald-700">green light</span> on the map to hold it for you.</p></div>
          ) : (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <p className="eyebrow text-slate-500">Bay</p>
                  <p className="font-display text-3xl font-extrabold">{TYPE_ICON[selected.type]} {selected.code}</p>
                  <p className="text-sm capitalize text-slate-600">{selected.type} · {rs(selected.pricePerHour)}/hour</p>
                </div>
                <span className={cx("rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", STATE_STYLE[selected.state ?? "free"].cls)}>{STATE_STYLE[selected.state ?? "free"].label}</span>
              </div>

              <DayTimeline busy={timeline} date={date} openMin={openMin} closeMin={closeMin} selStart={startIso} selEnd={endIso} />

              {selected.state === "free" && !typeOk && <Alert>This is a {selected.type} slot. It doesn&apos;t fit your {vehicle?.type}.</Alert>}
              {selected.state === "mine" && <Alert kind="success">You already have this slot for that time. See <Link className="underline" href="/bookings">My bookings</Link>.</Alert>}
              {selected.state !== "free" && selected.state !== "mine" && <Alert kind="info">This slot isn&apos;t free for your chosen time. Pick a green slot or change the time.</Alert>}

              {selected.state === "free" && typeOk && !canBook && (
                user ? (
                  <Alert kind="info">You are logged in as {user.role}. Only driver accounts can book bays.</Alert>
                ) : (
                  <Link href={`/login?next=/lots/${lot._id}`} className="flex w-full items-center justify-center rounded-full bg-signal-400 px-6 py-3 font-semibold text-ink-900 hover:bg-signal-300">Log in to book this bay →</Link>
                )
              )}
              {selected.state === "free" && canBook && !vehicle && (
                <Link href="/vehicles" className="flex w-full items-center justify-center rounded-full bg-signal-400 px-6 py-3 font-semibold text-ink-900 hover:bg-signal-300">Add your vehicle to book →</Link>
              )}
              {selected.state === "free" && typeOk && canBook && vehicle && (
                <div className="space-y-3 border-t-2 border-dashed border-slate-200 pt-4 text-sm">
                  <Row k="When" v={`${minToHhmm(start)} – ${minToHhmm((start + dur) % 1440)}, ${date}`} />
                  <Row k="Vehicle" v={<span className="plate text-xs">{vehicle.plateNumber}</span>} />
                  <Row k="Price" v={hold ? <b className="font-display text-2xl">{rs(hold.price)}</b> : "…"} />
                  {hold && (
                    <div className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-800">
                      <span className="font-mono text-base font-bold">{Math.floor(holdLeft / 60)}:{String(holdLeft % 60).padStart(2, "0")}</span> this bay is held just for you
                      <span className="ml-auto h-1.5 w-16 overflow-hidden rounded-full bg-violet-200"><span className="block h-full bg-violet-500 transition-all" style={{ width: `${(holdLeft / (rules.HOLD_MIN * 60)) * 100}%` }} /></span>
                    </div>
                  )}
                  <Button variant="signal" size="lg" className="w-full" onClick={confirm} disabled={submitting || !hold}>{submitting ? "Booking…" : "Confirm booking →"}</Button>
                </div>
              )}
            </>
          )}
          {error && <Alert>{error}</Alert>}
          {suggestion && (
            <Alert kind="info">
              Nearest free alternative: <b>{suggestion.code}</b>.{" "}
              <button onClick={takeSuggestion} className="font-medium underline">Select it</button>
            </Alert>
          )}
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{k}</span>
      <span className="text-right text-slate-900">{v}</span>
    </div>
  );
}

/** A bar for the selected day showing when this slot is busy, with the chosen window outlined. */
function DayTimeline({ busy, date, openMin, closeMin, selStart, selEnd }: { busy: Busy[]; date: string; openMin: number; closeMin: number; selStart: string; selEnd: string }) {
  const day0 = new Date(`${date}T00:00:00+05:00`).getTime();
  const span = closeMin - openMin;
  const pos = (iso: string) => Math.min(100, Math.max(0, (((new Date(iso).getTime() - day0) / 60000 - openMin) / span) * 100));
  const ticks = [];
  for (let m = Math.ceil(openMin / 180) * 180; m <= closeMin; m += 180) ticks.push(m);
  return (
    <div>
      <p className="eyebrow mb-1.5 text-slate-500">This bay on {date}</p>
      <div className="relative h-7 overflow-hidden rounded-lg bg-emerald-100 ring-1 ring-emerald-200">
        {busy.map((b, i) => (
          <div key={i} className={cx("absolute top-0 h-full", b.kind === "maintenance" ? "hazard" : "bg-rose-400")} style={{ left: `${pos(b.start)}%`, width: `${pos(b.end) - pos(b.start)}%` }} />
        ))}
        <div className="absolute inset-y-0 rounded-md border-[3px] border-signal-500 bg-signal-400/25" style={{ left: `${pos(selStart)}%`, width: `${pos(selEnd) - pos(selStart)}%` }} />
      </div>
      <div className="relative mt-1 h-3 text-[10px] text-slate-400">
        {ticks.map((m) => (
          <span key={m} className="absolute -translate-x-1/2" style={{ left: `${((m - openMin) / span) * 100}%` }}>{minToHhmm(m % 1440)}</span>
        ))}
      </div>
    </div>
  );
}
