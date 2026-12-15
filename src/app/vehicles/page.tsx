import { requirePage } from "@/lib/guard";
import { VehiclesManager } from "@/components/VehiclesManager";
import { PageTitle } from "@/components/ui";

export default async function VehiclesPage() {
  await requirePage("/vehicles");
  return (
    <>
      <PageTitle eyebrow="Driver" title="My vehicles" sub="The slot types you can book depend on your vehicle: bikes use bike bays, cars and EVs use car bays." />
      <VehiclesManager />
    </>
  );
}
