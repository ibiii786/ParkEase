import { LotEditor } from "@/components/admin/LotEditor";

export default async function AdminLotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LotEditor id={id} />;
}
