"use client";

import { cx } from "./ui";

export interface GridSlot {
  _id: string;
  code: string;
  floor: string;
  type: string;
  pricePerHour: number;
  position: { row: number; col: number };
  state?: string;
  status?: string;
}

/** cls = light badge style, car = colour of the car drawn in the bay (none for free / blocked bays). */
export const STATE_STYLE: Record<string, { cls: string; label: string; car?: string }> = {
  free: { cls: "bg-emerald-50 border-emerald-400 text-emerald-800", label: "Free" },
  reserved: { cls: "bg-rose-50 border-rose-300 text-rose-800", label: "Reserved", car: "#e5484d" },
  occupied: { cls: "bg-amber-50 border-amber-400 text-amber-900", label: "Occupied now", car: "#f5a524" },
  mine: { cls: "bg-sky-50 border-sky-400 text-sky-900", label: "Your booking", car: "#3b82f6" },
  held: { cls: "bg-violet-50 border-violet-300 text-violet-800", label: "Being booked", car: "#8b5cf6" },
  blocked: { cls: "bg-ink-900 border-ink-900 text-white", label: "Maintenance block" },
  maintenance: { cls: "bg-ink-900 border-ink-900 text-white", label: "Out of service" },
};

export const TYPE_ICON: Record<string, string> = { car: "", bike: "🏍", ev: "⚡", disabled: "♿", vip: "★" };

/** A car seen from above, nose pointing up. */
export function CarTop({ color, bike, className }: { color: string; bike?: boolean; className?: string }) {
  if (bike)
    return (
      <svg viewBox="0 0 28 48" className={className} aria-hidden>
        <rect x="11" y="4" width="6" height="40" rx="3" fill="#0b0e13" opacity=".55" />
        <rect x="9" y="14" width="10" height="20" rx="5" fill={color} />
        <rect x="5" y="12" width="18" height="2.5" rx="1.2" fill="#d9dde3" />
      </svg>
    );
  return (
    <svg viewBox="0 0 28 48" className={className} aria-hidden>
      <rect x="2" y="2" width="24" height="44" rx="8" fill={color} />
      <rect x="2" y="2" width="24" height="44" rx="8" fill="url(#cargloss)" />
      <path d="M5.5 14 Q14 9 22.5 14 L21.5 20 Q14 17.5 6.5 20Z" fill="#0b0e13" opacity=".78" />
      <rect x="6.5" y="21" width="15" height="12" rx="3" fill="#fff" opacity=".16" />
      <path d="M6.5 34.5 Q14 37 21.5 34.5 L22.5 40 Q14 43 5.5 40Z" fill="#0b0e13" opacity=".6" />
      <rect x="4.5" y="3" width="5" height="2" rx="1" fill="#fff7c2" />
      <rect x="18.5" y="3" width="5" height="2" rx="1" fill="#fff7c2" />
      <defs>
        <linearGradient id="cargloss" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".18" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function SlotGrid({
  slots,
  selectedId,
  onSelect,
  isDimmed,
  stateOf = (s) => s.state ?? "free",
}: {
  slots: GridSlot[];
  selectedId?: string | null;
  onSelect?: (s: GridSlot) => void;
  isDimmed?: (s: GridSlot) => boolean;
  stateOf?: (s: GridSlot) => string;
}) {
  const rows = Math.max(0, ...slots.map((s) => s.position.row)) + 1;
  const colsN = Math.max(0, ...slots.map((s) => s.position.col)) + 1;
  const byPos = new Map(slots.map((s) => [`${s.position.row}:${s.position.col}`, s]));

  return (
    <div className="overflow-x-auto rounded-3xl">
      <div className="asphalt relative inline-block min-w-full rounded-3xl p-5 pb-4 shadow-[inset_0_2px_30px_rgb(0_0_0/0.5)]">
        <div className="mb-3 flex items-center justify-between font-mono text-[10px] tracking-[0.25em] text-ink-400">
          <span>▲ ENTRY</span>
          <span>EXIT ▼</span>
        </div>
        <div className="mx-auto w-fit">
        {Array.from({ length: rows }).map((_, r) => {
          const facingDown = r % 2 === 1; // rows after a lane open towards the lane above
          return (
            <div key={r}>
              <div className="flex">
                {Array.from({ length: colsN }).map((_, c) => {
                  const s = byPos.get(`${r}:${c}`);
                  if (!s) return <div key={c} className="h-[84px] w-[60px] shrink-0" />;
                  const st = stateOf(s);
                  const style = STATE_STYLE[st] ?? STATE_STYLE.free;
                  const dim = isDimmed?.(s);
                  const selected = selectedId === s._id;
                  const blocked = st === "blocked" || st === "maintenance";
                  const num = s.code.split("-")[1] ?? s.code;
                  return (
                    <button
                      key={c}
                      type="button"
                      title={`${s.code} · ${s.type} · Rs ${s.pricePerHour}/h · ${style.label}`}
                      onClick={() => onSelect?.(s)}
                      className={cx(
                        "group relative flex h-[84px] w-[60px] shrink-0 flex-col items-center justify-center border-x-2 border-white/55 transition",
                        facingDown ? "border-b-2" : "border-t-2",
                        st === "free" && "hover:bg-emerald-400/15",
                        dim && "opacity-25",
                        selected && "z-10 rounded-md bg-signal-400/20 outline outline-[3px] outline-signal-400 animate-glow",
                      )}
                    >
                      {blocked ? (
                        <span className="hazard absolute inset-1.5 grid place-items-center rounded-sm">
                          <span className="rounded bg-ink-900/85 px-1 font-mono text-[10px] font-bold text-signal-300">{num}</span>
                        </span>
                      ) : style.car ? (
                        <>
                          <CarTop color={style.car} bike={s.type === "bike"} className={cx("h-[62px] w-[34px] drop-shadow-[0_4px_6px_rgb(0_0_0/0.6)] transition group-hover:scale-105", facingDown && "rotate-180", st === "held" && "opacity-70")} />
                          <span className={cx("absolute font-mono text-[9px] font-bold text-white/70", facingDown ? "bottom-0.5" : "top-0.5")}>{num}</span>
                        </>
                      ) : (
                        <>
                          {TYPE_ICON[s.type] && <span className="text-[15px] leading-none text-signal-300 opacity-90">{TYPE_ICON[s.type]}</span>}
                          <span className={cx("font-mono text-[12px] font-bold tracking-wide", selected ? "text-signal-300" : "text-white/85")}>{num}</span>
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgb(52_201_133/0.7)]" />
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              {r % 2 === 0 && r < rows - 1 && (
                <div className="relative my-3 flex h-8 items-center">
                  <div className="lane w-full opacity-80" />
                  <span className="absolute left-1/2 -translate-x-1/2 rounded bg-ink-900 px-2 font-mono text-[9px] tracking-[0.3em] text-ink-400">DRIVE LANE →</span>
                </div>
              )}
              {r % 2 === 1 && r < rows - 1 && <div className="h-3" />}
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );
}

export function Legend({ states }: { states: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
      {states.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          {s === "free" ? (
            <span className="grid h-4 w-4 place-items-center rounded border-2 border-dashed border-emerald-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /></span>
          ) : STATE_STYLE[s].car ? (
            <span className="h-4 w-2.5 rounded-[3px]" style={{ background: STATE_STYLE[s].car }} />
          ) : (
            <span className="hazard h-4 w-4 rounded" />
          )}
          {STATE_STYLE[s].label}
        </span>
      ))}
      <span className="ml-auto rounded-full bg-white px-2.5 py-1 text-slate-500 ring-1 ring-slate-200">♿ disabled · ⚡ EV · 🏍 bike · ★ VIP</span>
    </div>
  );
}
