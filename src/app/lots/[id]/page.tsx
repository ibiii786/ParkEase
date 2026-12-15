import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { currentUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { LotBooking } from "@/components/LotBooking";
import { RULES } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { lots, vehicles } = await cols();
  const lot = await lots.findOne({ _id: new ObjectId(id), isActive: true });
  if (!lot) notFound();
  const user = await currentUser();
  const myVehicles = user ? await vehicles.find({ userId: user._id }).toArray() : [];
  const plain = JSON.parse(JSON.stringify({ lot, myVehicles }));
  return (
    <LotBooking
      lot={plain.lot}
      vehicles={plain.myVehicles}
      user={user ? { name: user.name, role: user.role } : null}
      rules={{ ...RULES }}
    />
  );
}
