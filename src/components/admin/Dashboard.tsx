"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, rs } from "@/lib/client";
import { Card, PageTitle, Select } from "../ui";

interface Data {
  kpis: { bookings: number; revenue: number; avgDurationMin: number; cancelled: number; noShows: number } | null;
  byStatus: { _id: string; count: number }[];
  revenueByDay: { _id: string; revenue: number; bookings: number }[];
  heatmap: { _id: { dow: number; hour: number }; count: number }[];
  durations: { _id: number | string; count: number }[];
  topSlots: { _id: string; code: string; bookings: number; minutes: number }[];
  byVehicleType: { _id: string; count: number }[];
  occupancy: { lotId: string; name: string; bookings: number; slots: number; occupancyPct: number }[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS_COLOR: Record<string, string> = { completed: "#15ad6c", confirmed: "#3b82f6", checked_in: "#f2b600", cancelled: "#a29d90", no_show: "#e5484d" };
const DUR_LABEL: Record<string, string> = { "0": "< 1 h", "60": "1–2 h", "120": "2–4 h", "240": "4–8 h", "480": "8–12 h", other: "other" };

export function Dashboard({ lots }: { lots: { _id: string; name: string }[] }) {
  const [days, setDays] = useState(30);
  const [lotId, setLotId] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Data>(`/api/admin/analytics?days=${days}${lotId ? `&lotId=${lotId}` : ""}`).then(setData).catch((e) => setError(e.message));
  }, [days, lotId]);

  const k = data?.kpis;
  const maxHeat = Math.max(1, ...(data?.heatmap ?? []).map((h) => h.count));
  const heat = new Map((data?.heatmap ?? []).map((h) => [`${h._id.dow}:${h._id.hour}`, h.count]));

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Live analytics"
        title="Dashboard"
        sub="Every number here is computed live by MongoDB aggregation pipelines ($facet, $group, $dateTrunc, $bucket, $lookup)."
        right={
          <div className="flex gap-2">
            <Select value={lotId} onChange={(e) => { setData(null); setLotId(e.target.value); }} className="w-56"><option value="">All lots</option>{lots.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}</Select>
            <Select value={days} onChange={(e) => { setData(null); setDays(Number(e.target.value)); }} className="w-36">{[7, 30, 90].map((d) => <option key={d} value={d}>Last {d} days</option>)}</Select>
          </div>
        }
      />
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {!data ? <p className="text-sm text-slate-500">Crunching numbers…</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Kpi label="Revenue (completed)" value={rs(k?.revenue ?? 0)} dark />
            <Kpi label="Bookings" value={(k?.bookings ?? 0).toLocaleString()} />
            <Kpi label="Avg. duration" value={`${Math.round(k?.avgDurationMin ?? 0)} min`} />
            <Kpi label="Cancellation rate" value={pct(k?.cancelled, k?.bookings)} />
            <Kpi label="No-show rate" value={pct(k?.noShows, k?.bookings)} />
          </div>

          <Card className="rounded-3xl">
            <h2 className="mb-4 text-xl font-bold">Revenue per day</h2>
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={data.revenueByDay.map((r) => ({ day: new Date(r._id).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short" }), revenue: r.revenue, bookings: r.bookings }))}>
                  <defs>
                    <linearGradient id="rev" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffcc1a" stopOpacity={0.55} /><stop offset="1" stopColor="#ffcc1a" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e1d8" vertical={false} />
                  <XAxis dataKey="day" fontSize={11} tickLine={false} axisLine={false} stroke="#78746a" />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} stroke="#78746a" />
                  <Tooltip formatter={(v, n) => (n === "revenue" ? rs(Number(v)) : v)} contentStyle={{ borderRadius: 12, border: "1px solid #e4e1d8" }} />
                  <Area type="monotone" dataKey="revenue" stroke="#0e1218" strokeWidth={2.5} fill="url(#rev)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="rounded-3xl">
              <h2 className="mb-1 text-lg font-bold">Peak hours</h2>
              <p className="mb-3 text-xs text-slate-500">Bookings by start hour and weekday (Pakistan time). Darker means busier.</p>
              <div>
                <table className="w-full table-fixed text-[10px]">
                  <thead><tr><th className="w-8" />{Array.from({ length: 24 }, (_, h) => <th key={h} className="font-normal text-slate-400">{h % 3 === 0 ? h : ""}</th>)}</tr></thead>
                  <tbody>
                    {[2, 3, 4, 5, 6, 7, 1].map((dow) => (
                      <tr key={dow}>
                        <td className="pr-2 text-slate-500">{DAYS[dow - 1]}</td>
                        {Array.from({ length: 24 }, (_, h) => {
                          const c = heat.get(`${dow}:${h}`) ?? 0;
                          return <td key={h} title={`${DAYS[dow - 1]} ${h}:00 · ${c} bookings`}><div className="m-[1px] h-5 rounded-[4px]" style={{ background: c ? `rgba(14,18,24,${0.08 + 0.92 * (c / maxHeat)})` : "#efede7" }} /></td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="rounded-3xl">
              <h2 className="mb-3 text-lg font-bold">Occupancy by lot</h2>
              <div className="space-y-3">
                {data.occupancy.map((o) => (
                  <div key={o.lotId}>
                    <div className="flex justify-between text-sm"><span>{o.name}</span><span className="font-medium">{o.occupancyPct}%</span></div>
                    <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[linear-gradient(90deg,#0e1218,#2f3846)] shadow-[inset_-3px_0_0_#ffcc1a]" style={{ width: `${Math.min(100, o.occupancyPct)}%` }} /></div>
                    <p className="mt-0.5 text-xs text-slate-500">{o.bookings} bookings · {o.slots} slots · booked hours ÷ open hours</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="rounded-3xl">
              <h2 className="mb-3 text-lg font-bold">Booking status</h2>
              <div className="h-52">
                <ResponsiveContainer>
                  <BarChart data={data.byStatus.map((s) => ({ name: s._id.replace("_", " "), count: s.count, key: s._id }))} layout="vertical">
                    <XAxis type="number" fontSize={11} /><YAxis type="category" dataKey="name" fontSize={11} width={80} /><Tooltip />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]}>{data.byStatus.map((s) => <Cell key={s._id} fill={STATUS_COLOR[s._id] ?? "#64748b"} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="rounded-3xl">
              <h2 className="mb-3 text-lg font-bold">How long people park</h2>
              <div className="h-52">
                <ResponsiveContainer>
                  <BarChart data={data.durations.map((d) => ({ name: DUR_LABEL[String(d._id)] ?? d._id, count: d.count }))}>
                    <XAxis dataKey="name" fontSize={11} /><YAxis fontSize={11} /><Tooltip /><Bar dataKey="count" fill="#0e1218" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="rounded-3xl">
              <h2 className="mb-3 text-lg font-bold">Busiest slots</h2>
              <ol className="space-y-1.5 text-sm">
                {data.topSlots.map((s, i) => (
                  <li key={s._id} className="flex justify-between"><span><span className="mr-2 inline-grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-[11px] text-slate-500">{i + 1}</span><b className="font-mono">{s.code}</b></span><span className="text-slate-600">{s.bookings} bookings · {Math.round(s.minutes / 60)} h</span></li>
                ))}
              </ol>
              <h3 className="mb-2 mt-4 text-sm font-semibold">By vehicle type</h3>
              <div className="flex gap-3 text-sm">{data.byVehicleType.map((v) => <span key={v._id} className="rounded-full bg-slate-100 px-2 py-0.5 capitalize">{v._id}: {v.count}</span>)}</div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <div className={dark ? "asphalt relative overflow-hidden rounded-3xl p-5" : "rounded-3xl border border-slate-200 bg-white p-5"}>
      <p className={dark ? "eyebrow text-signal-400" : "eyebrow text-slate-500"}>{label}</p>
      <p className={dark ? "mt-2 font-display text-3xl font-extrabold text-white" : "mt-2 font-display text-3xl font-extrabold"}>{value}</p>
      {dark && <span className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-signal-400/20 blur-xl" />}
    </div>
  );
}

const pct = (a?: number, b?: number) => (b ? `${Math.round(((a ?? 0) / b) * 1000) / 10}%` : "0%");
