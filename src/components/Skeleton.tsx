import { cx } from "./ui";

/** Shimmering placeholder shown while a page loads from the database. */
export function Bone({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-slate-200/80", className)} />;
}

export function LoadingBar({ label = "Loading" }: { label?: string }) {
  return (
    <div className="mb-8 flex items-center gap-3 font-mono text-xs tracking-[0.2em] text-slate-500" role="status" aria-live="polite">
      <span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
        <span className="absolute inset-y-0 left-0 w-1/2 animate-[slide_1s_ease-in-out_infinite] rounded-full bg-signal-500" />
      </span>
      {label.toUpperCase()}…
    </div>
  );
}

export function PageSkeleton({ label }: { label?: string }) {
  return (
    <div>
      <LoadingBar label={label} />
      <Bone className="mb-3 h-10 w-72" />
      <Bone className="mb-8 h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Bone className="h-40" />
        <Bone className="h-40" />
        <Bone className="h-40" />
      </div>
      <Bone className="mt-6 h-64" />
    </div>
  );
}
