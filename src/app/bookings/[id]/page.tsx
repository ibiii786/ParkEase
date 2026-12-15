import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import QRCode from "qrcode";
import { requirePage } from "@/lib/guard";
import { cols } from "@/lib/db";
import { fmtDateTime, fmtTime } from "@/lib/time";
import { Alert, Card, StatusBadge } from "@/components/ui";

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
    <div className="mx-auto max-w-md space-y-4">
      <Link href="/bookings" className="text-sm text-emerald-700 hover:underline">← My bookings</Link>
      {isNew && <Alert kind="success">Booked! Show this pass (or tell the attendant your code) when you arrive.</Alert>}
      <Card className="overflow-hidden p-0">
        <div className="bg-emerald-700 px-6 py-4 text-white">
          <p className="text-xs uppercase tracking-widest text-emerald-100">Parking pass</p>
          <p className="text-lg font-semibold">{lot?.name}</p>
          <p className="text-sm text-emerald-100">{lot?.address}</p>
        </div>
        <div className="flex flex-col items-center gap-2 px-6 py-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR code for ${r.bookingCode}`} width={220} height={220} />
          <p className="font-mono text-2xl font-bold tracking-wider">{r.bookingCode}</p>
          <StatusBadge status={r.status} />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-dashed border-slate-300 px-6 py-5 text-sm">
          <dt className="text-slate-500">Slot</dt><dd className="text-right text-lg font-semibold">{r.slotCode}</dd>
          <dt className="text-slate-500">From</dt><dd className="text-right">{fmtDateTime(r.startTime)}</dd>
          <dt className="text-slate-500">Until</dt><dd className="text-right">{fmtTime(r.endTime)}</dd>
          <dt className="text-slate-500">Vehicle</dt><dd className="text-right font-mono">{r.plateNumber}{vehicle?.make ? ` · ${vehicle.make}` : ""}</dd>
          <dt className="text-slate-500">Price</dt><dd className="text-right">Rs {r.price.total.toLocaleString()}{r.price.overstay ? ` (incl. Rs ${r.price.overstay} overstay)` : ""}</dd>
          {r.checkInAt && <><dt className="text-slate-500">Checked in</dt><dd className="text-right">{fmtTime(r.checkInAt)}</dd></>}
          {r.checkOutAt && <><dt className="text-slate-500">Checked out</dt><dd className="text-right">{fmtTime(r.checkOutAt)}</dd></>}
        </dl>
      </Card>
      <Card>
        <p className="mb-2 text-sm font-semibold">History</p>
        <ol className="space-y-1 text-sm">
          {r.statusHistory.map((h, i) => (
            <li key={i} className="flex justify-between gap-2"><StatusBadge status={h.status} /><span className="text-slate-500">{fmtDateTime(h.at)}{h.note ? ` · ${h.note}` : ""}</span></li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
