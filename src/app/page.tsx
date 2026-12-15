import { listLots } from "@/lib/lots";
import { LotsBrowser } from "@/components/LotsBrowser";

export const dynamic = "force-dynamic";

export default async function Home() {
  const lots = await listLots();
  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 px-6 py-10 text-white sm:px-10">
        <h1 className="max-w-2xl text-3xl font-semibold sm:text-4xl">Reserve your parking slot before you leave home.</h1>
        <p className="mt-3 max-w-xl text-emerald-50/90">
          Pick a lot, choose the exact time you need, and get a slot that is guaranteed to be yours. No double bookings.
        </p>
        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <Stat n={lots.length} label="parking lots" />
          <Stat n={lots.reduce((a, l) => a + l.totalSlots, 0)} label="slots" />
          <Stat n={lots.reduce((a, l) => a + l.freeNow, 0)} label="free right now" />
        </div>
      </section>
      <LotsBrowser initial={JSON.parse(JSON.stringify(lots))} />
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <p className="text-2xl font-semibold">{n}</p>
      <p className="text-emerald-100/80">{label}</p>
    </div>
  );
}
