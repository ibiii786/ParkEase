import { cols } from "@/lib/db";
import { ReservationsAdmin } from "@/components/admin/ReservationsAdmin";

export const dynamic = "force-dynamic";

export default async function AdminReservationsPage() {
  const { lots } = await cols();
  const list = await lots.find({}, { projection: { name: 1 } }).sort({ name: 1 }).toArray();
  return <ReservationsAdmin lots={list.map((l) => ({ _id: l._id.toHexString(), name: l.name }))} />;
}
