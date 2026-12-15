import Link from "next/link";
import { listLots } from "@/lib/lots";
import { LotsBrowser } from "@/components/LotsBrowser";
import { CarTop } from "@/components/SlotGrid";

export const dynamic = "force-dynamic";

export default async function Home() {
  const lots = await listLots();
  const total = lots.reduce((a, l) => a + l.totalSlots, 0);
  const free = lots.reduce((a, l) => a + l.freeNow, 0);

  return (
    <div className="space-y-20">
      {/* ---------- hero */}
      <section className="asphalt relative -mx-4 overflow-hidden rounded-[2rem] px-6 pb-0 pt-12 sm:mx-0 sm:px-12 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div className="animate-rise">
            <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-slate-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_2px_rgb(52_201_133/0.6)]" />
              Live in Islamabad · {free} bays free now
            </p>
            <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] text-white sm:text-6xl">
              Your bay is <span className="relative whitespace-nowrap text-signal-400">waiting<svg viewBox="0 0 200 12" className="absolute -bottom-2 left-0 w-full" preserveAspectRatio="none" aria-hidden><path d="M2 8 Q50 2 100 6 T198 5" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" /></svg></span>
              <br />before you leave home.
            </h1>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-slate-300">
              Pick a lot, choose the exact minutes you need and lock a slot that is yours alone. Every booking is checked inside a database transaction, so two drivers can never get the same bay.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#lots" className="rounded-full bg-signal-400 px-6 py-3 font-semibold text-ink-900 shadow-[0_10px_30px_-10px_rgb(255_204_26/0.8)] transition hover:bg-signal-300">Find a slot →</a>
              <Link href="/register" className="rounded-full border border-white/15 px-6 py-3 font-semibold text-white transition hover:bg-white/10">Create free account</Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-4">
              <HeroStat n={lots.length} label="parking lots" />
              <HeroStat n={total} label="total bays" />
              <HeroStat n={free} label="free right now" accent />
            </dl>
          </div>
          <HeroBays />
        </div>
        {/* road with a passing car */}
        <div className="relative -mx-6 mt-12 h-16 overflow-hidden border-t border-white/5 bg-black/25 sm:-mx-12">
          <div className="lane absolute inset-x-0 top-1/2 -translate-y-1/2 opacity-60" />
          <div className="absolute top-1/2 -translate-y-1/2 animate-drive">
            <CarTop color="#ffcc1a" className="h-[34px] w-[20px] rotate-90 drop-shadow-[0_0_12px_rgb(255_204_26/0.5)]" />
          </div>
        </div>
      </section>

      {/* ---------- how it works */}
      <section>
        <p className="eyebrow mb-3 flex items-center gap-2 text-slate-500"><span className="h-2 w-6 rounded-sm bg-signal-400" />How it works</p>
        <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">Three steps from couch to car park.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["01", "Choose a lot", "Search by name or area, or let your browser find the lots nearest to you."],
            ["02", "Pick your minutes", "Set arrival time and duration. The live bay map shows what is free for exactly that window."],
            ["03", "Show your pass", "Get a QR pass. The attendant scans it, checks you in and out, and overstays are billed fairly."],
          ].map(([n, t, d], i) => (
            <div key={n} className="card-lift relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6" style={{ animationDelay: `${i * 80}ms` }}>
              <span className="font-display text-6xl font-extrabold text-slate-200">{n}</span>
              <h3 className="-mt-6 text-xl font-bold">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{d}</p>
              <span className="absolute right-0 top-0 h-full w-1.5 bg-[repeating-linear-gradient(180deg,var(--color-signal-400)_0_14px,transparent_14px_26px)] opacity-70" />
            </div>
          ))}
        </div>
      </section>

      {/* ---------- lots */}
      <section id="lots" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-3 flex items-center gap-2 text-slate-500"><span className="h-2 w-6 rounded-sm bg-signal-400" />Parking lots</p>
            <h2 className="text-3xl font-bold sm:text-4xl">Where are you headed?</h2>
          </div>
        </div>
        <LotsBrowser initial={JSON.parse(JSON.stringify(lots))} />
      </section>

      {/* ---------- under the hood */}
      <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white">
        <div className="grid lg:grid-cols-[1fr_1.3fr]">
          <div className="p-8 sm:p-10">
            <p className="eyebrow mb-3 text-slate-500">Under the hood</p>
            <h2 className="text-3xl font-bold">Zero double bookings, guaranteed by MongoDB.</h2>
            <p className="mt-4 text-slate-600">Each booking runs in a multi-document transaction that locks the slot, checks for overlapping time ranges with a partial index, and only then inserts. Twenty simultaneous requests for one bay produce exactly one booking.</p>
          </div>
          <div className="grid grid-cols-2 gap-px bg-slate-200 sm:grid-cols-3">
            {[
              ["Transactions", "snapshot + majority"],
              ["$jsonSchema", "validators on every write"],
              ["Partial index", "fast overlap check"],
              ["2dsphere", "$geoNear for nearest lots"],
              ["TTL index", "5-minute slot holds"],
              ["Aggregation", "$facet analytics"],
            ].map(([t, d]) => (
              <div key={t} className="bg-white p-5 transition hover:bg-signal-50">
                <p className="font-mono text-sm font-bold text-ink-900">{t}</p>
                <p className="mt-1 text-xs text-slate-500">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function HeroStat({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <div className="px-4 first:pl-0">
      <dd className={`font-display text-3xl font-extrabold ${accent ? "text-emerald-400" : "text-white"}`}>{n}</dd>
      <dt className="text-xs text-slate-400">{label}</dt>
    </div>
  );
}

/** Decorative top-down car park with one bay reserved for "you". */
function HeroBays() {
  const top = ["#e5484d", null, "#3b82f6", "#f5a524", null, "#94a3b8"];
  const bottom = [null, "#cbd5e1", "#e5484d", "you", null, "#8b5cf6"];
  const bay = (c: string | null, i: number, flip: boolean) => (
    <div key={i} className={`relative grid h-24 w-14 place-items-center border-x-2 border-white/40 ${flip ? "border-t-2" : "border-b-2"}`}>
      {c === "you" ? (
        <div className="absolute inset-1 grid animate-glow place-items-center rounded-md bg-signal-400/20 outline outline-[3px] outline-signal-400">
          <span className="font-mono text-[10px] font-bold text-signal-300">YOURS</span>
        </div>
      ) : c ? (
        <CarTop color={c} className={`h-[70px] w-[38px] drop-shadow-[0_6px_8px_rgb(0_0_0/0.6)] ${flip ? "" : "rotate-180"}`} />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgb(52_201_133/0.7)]" />
      )}
    </div>
  );
  return (
    <div className="relative mx-auto hidden w-fit [perspective:1200px] sm:block">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 [transform:rotateX(18deg)_rotateZ(-6deg)] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)]">
        <div className="flex">{top.map((c, i) => bay(c, i, false))}</div>
        <div className="relative my-4 h-6"><div className="lane absolute inset-x-0 top-1/2 -translate-y-1/2" /></div>
        <div className="flex">{bottom.map((c, i) => bay(c, i, true))}</div>
      </div>
      <div className="absolute -right-4 bottom-6 animate-rise rounded-2xl bg-white p-4 text-ink-900 shadow-2xl [animation-delay:300ms]">
        <p className="eyebrow text-slate-500">Booked · L1-B04</p>
        <p className="mt-1 font-display text-lg font-bold">Today, 10:00 – 12:00</p>
        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500"><span className="plate text-[11px]">ICT-3853</span> Rs 160</p>
      </div>
    </div>
  );
}
