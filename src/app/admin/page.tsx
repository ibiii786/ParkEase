import { cols } from "@/lib/db";
import { Dashboard } from "@/components/admin/Dashboard";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const { lots } = await cols();
  const list = await lots.find({}, { projection: { name: 1 } }).sort({ name: 1 }).toArray();
  return <Dashboard lots={list.map((l) => ({ _id: l._id.toHexString(), name: l.name }))} />;
}
