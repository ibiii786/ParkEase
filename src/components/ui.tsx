import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "signal" | "secondary" | "danger" | "ghost";
const variants: Record<Variant, string> = {
  primary: "bg-ink-900 text-white shadow-[0_6px_16px_-8px_rgb(14_18_24/0.7)] hover:bg-ink-700 disabled:bg-ink-400 disabled:shadow-none",
  signal: "bg-signal-400 text-ink-900 shadow-[0_6px_18px_-8px_rgb(242_182_0/0.9)] hover:bg-signal-300 disabled:bg-signal-200 disabled:text-ink-500",
  secondary: "bg-white text-ink-900 border border-slate-300 hover:border-ink-900 disabled:text-slate-400 disabled:hover:border-slate-300",
  danger: "bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 hover:border-rose-400 disabled:text-rose-300",
  ghost: "text-slate-700 hover:bg-slate-200/70",
};

export function Button({ variant = "primary", className, size = "md", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-signal-300",
        size === "sm" ? "px-3 py-1 text-[13px]" : size === "lg" ? "px-6 py-3 text-base" : "px-5 py-2 text-sm",
        variants[variant],
        className,
      )}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  const pad = className && /(^|\s)p-\d/.test(className) ? "" : "p-5";
  return <div className={cx("rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_1px_0_rgb(255_255_255)_inset,0_10px_30px_-22px_rgb(14_18_24/0.45)]", pad, className)}>{children}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="eyebrow mb-1.5 block text-slate-500">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-ink-900 focus:ring-4 focus:ring-signal-200";
export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(inputCls, p.className)} />;
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(inputCls, "cursor-pointer appearance-none bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat pr-9", p.className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5l5-5' fill='none' stroke='%230e1218' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E\")", ...p.style }} />;
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: ReactNode }) {
  const c = {
    error: "border-rose-200 bg-rose-50 text-rose-900 before:bg-rose-500",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900 before:bg-emerald-500",
    info: "border-signal-200 bg-signal-50 text-ink-900 before:bg-signal-500",
  }[kind];
  return <div className={cx("relative overflow-hidden rounded-xl border py-2.5 pl-4 pr-3 text-sm before:absolute before:inset-y-0 before:left-0 before:w-1", c)}>{children}</div>;
}

const statusStyle: Record<string, string> = {
  confirmed: "bg-sky-50 text-sky-800 ring-sky-200 [--dot:var(--color-sky-500)]",
  checked_in: "bg-signal-50 text-signal-700 ring-signal-200 [--dot:var(--color-signal-500)]",
  completed: "bg-emerald-50 text-emerald-800 ring-emerald-200 [--dot:var(--color-emerald-500)]",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200 [--dot:var(--color-slate-400)]",
  no_show: "bg-rose-50 text-rose-800 ring-rose-200 [--dot:var(--color-rose-500)]",
};
export function StatusBadge({ status, kind }: { status: string; kind?: string }) {
  if (kind === "maintenance") return <span className="hazard rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white [text-shadow:0_1px_2px_#000]">maintenance</span>;
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ring-1", statusStyle[status] ?? "bg-slate-100 ring-slate-200")}>
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--dot,#999)]" />
      {status.replace("_", " ")}
    </span>
  );
}

export function PageTitle({ title, sub, right, eyebrow }: { title: string; sub?: string; right?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-8 flex animate-rise flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2 flex items-center gap-2 text-slate-500"><span className="h-2 w-6 rounded-sm bg-signal-400" />{eyebrow}</p>}
        <h1 className="text-3xl font-bold text-ink-900 sm:text-4xl">{title}</h1>
        {sub && <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/60 p-10 text-center text-sm text-slate-500">
      <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-lg border-2 border-dashed border-slate-300 font-display text-lg font-bold text-slate-400">P</div>
      {children}
    </div>
  );
}

/** Segmented pill control used for tabs and floor pickers. */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx("rounded-full px-4 py-1.5 text-sm transition", value === o.value ? "bg-ink-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("relative grid h-8 w-8 place-items-center rounded-lg bg-signal-400 font-display text-lg font-extrabold text-ink-900 shadow-[inset_0_-3px_0_rgb(0_0_0/0.15)]", className)}>
      P
      <span className="absolute -bottom-1 left-1/2 h-1.5 w-0.5 -translate-x-1/2 bg-ink-900/70" />
    </span>
  );
}

export { cx };
