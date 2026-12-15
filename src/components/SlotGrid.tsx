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

export const STATE_STYLE: Record<string, { cls: string; label: string }> = {
  free: { cls: "bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100", label: "Free" },
  reserved: { cls: "bg-rose-100 border-rose-300 text-rose-800", label: "Reserved" },
  occupied: { cls: "bg-amber-100 border-amber-400 text-amber-900", label: "Occupied now" },
  mine: { cls: "bg-sky-100 border-sky-500 text-sky-900", label: "Your booking" },
  held: { cls: "bg-violet-100 border-violet-300 text-violet-800", label: "Being booked" },
  blocked: { cls: "bg-zinc-700 border-zinc-800 text-white", label: "Maintenance block" },
  maintenance: { cls: "bg-zinc-700 border-zinc-800 text-white", label: "Out of service" },
};

export const TYPE_ICON: Record<string, string> = { car: "", bike: "🏍", ev: "⚡", disabled: "♿", vip: "★" };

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
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full rounded-xl bg-slate-800 p-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r}>
            <div className="flex gap-1.5">
              {Array.from({ length: colsN }).map((_, c) => {
                const s = byPos.get(`${r}:${c}`);
                if (!s) return <div key={c} className="h-16 w-14 shrink-0" />;
                const st = stateOf(s);
                const dim = isDimmed?.(s);
                return (
                  <button
                    key={c}
                    type="button"
                    title={`${s.code} · ${s.type} · Rs ${s.pricePerHour}/h · ${STATE_STYLE[st]?.label ?? st}`}
                    onClick={() => onSelect?.(s)}
                    className={cx(
                      "flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-md border-2 text-[11px] font-semibold transition",
                      STATE_STYLE[st]?.cls,
                      dim && "opacity-30",
                      selectedId === s._id && "ring-4 ring-yellow-300",
                    )}
                  >
                    <span className="text-sm leading-none">{TYPE_ICON[s.type] || "🚗"}</span>
                    <span className="mt-1">{s.code.split("-")[1]}</span>
                  </button>
                );
              })}
            </div>
            {/* driving lane between every two rows */}
            {r % 2 === 0 && r < rows - 1 && <div className="my-2 h-5 border-y border-dashed border-slate-500 text-center text-[9px] leading-5 tracking-[0.3em] text-slate-400">DRIVE LANE</div>}
            {r % 2 === 1 && r < rows - 1 && <div className="h-1.5" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Legend({ states }: { states: string[] }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-slate-600">
      {states.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={cx("inline-block h-3.5 w-3.5 rounded border-2", STATE_STYLE[s].cls)} />
          {STATE_STYLE[s].label}
        </span>
      ))}
      <span className="text-slate-400">·</span>
      <span>♿ disabled · ⚡ EV · 🏍 bike · ★ VIP</span>
    </div>
  );
}
