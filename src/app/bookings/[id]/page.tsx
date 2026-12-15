import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import QRCode from "qrcode";
import { requirePage } from "@/lib/guard";
import { cols } from "@/lib/db";
import { fmtDateTime, fmtTime } from "@/lib/time";
import { Alert, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function BookingPass({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params;
  const { new: isNew } = await searchParams;
  const user = await requirePage(`/bookings/${id}`);
  if (!ObjectId.isValid(id)) notFound();
  const { reservations, lots, vehicles } = await cols();
  const r = await reservations.findOne({ _id: new ObjectId(id) });
  if (!r || (user.role === "driver" && !r.userId.equals(user._id))) notFound();
  const [lot, vehicle] = await Promise.all([lots.findOne({ _id: r.lotId }), r.vehicleId ? vehicles.findOne({ _id: r.vehicleId }) : null]);
  const qr = await QRCode.toDataURL(r.bookingCode, { margin: 1, width: 220 });

  return (
    <div className="mx-auto max-w-md animate-rise space-y-5">
      <Link href="/bookings" className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-white">← My bookings</Link>
      {isNew && <Alert kind="success">Booked! Show this pass, or tell the attendant your code, when you arrive.</Alert>}

      {/* ticket */}
      <div className="relative drop-shadow-[0_30px_40px_rgb(14_18_24/0.25)]">
        <div className="asphalt rounded-t-[1.75rem] px-7 pb-6 pt-6">
          <div className="flex items-center justify-between">
            <p className="eyebrow text-signal-400">Parking pass</p>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-3 font-display text-2xl font-bold">{lot?.name}</p>
          <p className="text-sm text-slate-400">{lot?.address}</p>
          <div className="mt-6 flex items-end justify-between">
            <div>
              <p className="eyebrow text-slate-500">Bay</p>
              <p className="font-display text-5xl font-extrabold leading-none text-signal-400">{r.slotCode}</p>
            </div>
            <div className="text-right">
              <p className="eyebrow text-slate-500">Date</p>
              <p className="font-semibold">{fmtDateTime(r.startTime).split(",").slice(0, 2).join(",")}</p>
            </div>
          </div>
        </div>
        {/* perforation */}
        <div className="relative h-6 bg-white">
          <span className="absolute -left-3 top-0 h-6 w-6 rounded-full bg-slate-50" />
          <span className="absolute -right-3 top-0 h-6 w-6 rounded-full bg-slate-50" />
          <span className="absolute inset-x-5 top-1/2 border-t-2 border-dashed border-slate-200" />
        </div>
        <div className="rounded-b-[1.75rem] bg-white px-7 pb-7">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <Info k="Arrive" v={fmtTime(r.startTime)} big />
            <Info k="Leave by" v={fmtTime(r.endTime)} big right />
            <Info k="Vehicle" v={<span className="plate">{r.plateNumber}</span>} sub={vehicle?.make} />
            <Info k="Total" v={`Rs ${r.price.total.toLocaleString()}`} sub={r.price.overstay ? `incl. Rs ${r.price.overstay} overstay` : undefined} right big />
            {r.checkInAt && <Info k="Checked in" v={fmtTime(r.checkInAt)} />}
            {r.checkOutAt && <Info k="Checked out" v={fmtTime(r.checkOutAt)} right />}
          </div>
          <div className="mt-6 flex flex-col items-center rounded-2xl bg-slate-50 p-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR code for ${r.bookingCode}`} width={190} height={190} className="rounded-xl bg-white p-2 ring-1 ring-slate-200" />
            <p className="mt-3 font-mono text-2xl font-bold tracking-[0.2em]">{r.bookingCode}</p>
            <p className="text-xs text-slate-500">Show at the gate</p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6">
        <p className="eyebrow mb-4 text-slate-500">Timeline</p>
        <ol className="relative space-y-4 border-l-2 border-dashed border-slate-200 pl-5">
          {r.statusHistory.map((h, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-ink-900 ring-2 ring-signal-400" />
              <StatusBadge status={h.status} />
              <p className="mt-1 text-xs text-slate-500">{fmtDateTime(h.at)}{h.note ? ` · ${h.note}` : ""}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Info({ k, v, sub, right, big }: { k: string; v: React.ReactNode; sub?: string; right?: boolean; big?: boolean }) {
  return (
    <div className={right ? "text-right" : ""}>
      <p className="eyebrow text-slate-500">{k}</p>
      <p className={big ? "font-display text-xl font-bold" : "mt-0.5 font-semibold"}>{v}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}
