import { requirePage } from "@/lib/guard";
import { cols } from "@/lib/db";
import { StaffBoard } from "@/components/StaffBoard";
import { PageTitle } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const user = await requirePage("/staff", "attendant", "admin");
  const { lots } = await cols();
  const all = await lots.find({}, { projection: { name: 1 } }).sort({ name: 1 }).toArray();
  const mine = user.assignedLotId ? all.filter((l) => l._id.equals(user.assignedLotId!)) : all;
  return (
    <>
      <PageTitle eyebrow="Staff" title="Attendant desk" sub="Check vehicles in and out. Search by booking code (from the driver's pass) or plate number." />
      <StaffBoard lots={mine.map((l) => ({ _id: l._id.toHexString(), name: l.name }))} />
    </>
  );
}
