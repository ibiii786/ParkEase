"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { CleanupReport } from "@/lib/cleanup";
import { Alert, Button, PageTitle } from "../ui";

const ADDED: [keyof CleanupReport["added"], string][] = [
  ["bookings", "Bookings & maintenance blocks"],
  ["lots", "Parking lots"],
  ["slots", "Slots"],
  ["users", "Registered accounts"],
  ["vehicles", "Vehicles"],
  ["notifications", "Notifications"],
  ["holds", "Slot holds"],
  ["auditEntries", "Audit log entries"],
];
const RESTORED: [keyof CleanupReport["restored"], string][] = [
  ["bookings", "Demo bookings checked in / out or cancelled by staff"],
  ["lots", "Demo lots with edited settings"],
  ["slots", "Demo slots with changed type, price or status"],
  ["users", "Demo users with a changed role"],
];

export function TestDataCleaner() {
  const [r, setR] = useState<CleanupReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<CleanupReport | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api<CleanupReport>("/api/admin/cleanup").then(setR).catch((e: Error) => setError(e.message));
  }, [version]);

  const total = r ? Object.values(r.added).reduce((a, b) => a + b, 0) + Object.values(r.restored).reduce((a, b) => a + b, 0) : 0;

  async function clean() {
    setBusy(true);
    setError(null);
    try {
      const res = await api<CleanupReport>("/api/admin/cleanup", { method: "POST" });
      setDone(res);
      setConfirming(false);
      setR(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Admin"
        title="Test data"
        sub="Remove everything that was added or changed while testing the site, and keep the original demo data (3 lots, demo accounts and sample bookings)."
      />
      {done && (
        <Alert kind="success">
          Cleaned. Removed {Object.values(done.added).reduce((a, b) => a + b, 0)} added records and put back {Object.values(done.restored).reduce((a, b) => a + b, 0)} changed demo records.
          {done.added.users > 0 && " Test accounts were deleted, so anyone using one is now logged out."}
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      {!r ? (
        !error && <p className="text-sm text-slate-500">Checking the database…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold">Added while testing</h2>
              <p className="mb-4 text-sm text-slate-500">Created after the demo data was seeded on {new Date(r.seededAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}. These will be deleted.</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {ADDED.map(([k, label]) => (
                  <div key={k} className={`rounded-2xl p-4 ${r.added[k] ? "bg-rose-50 ring-1 ring-rose-200" : "bg-slate-50"}`}>
                    <p className={`font-display text-3xl font-extrabold ${r.added[k] ? "text-rose-700" : "text-slate-300"}`}>{r.added[k]}</p>
                    <p className="text-xs text-slate-600">{label}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-3xl border border-slate-200 bg-white p-6">
              <h2 className="text-lg font-bold">Demo data changed while testing</h2>
              <p className="mb-4 text-sm text-slate-500">These will be put back the way they were seeded.</p>
              <ul className="space-y-2 text-sm">
                {RESTORED.map(([k, label]) => (
                  <li key={k} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
                    <span>{label}</span>
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${r.restored[k] ? "bg-signal-100 text-signal-700" : "bg-slate-100 text-slate-400"}`}>{r.restored[k]}</span>
                  </li>
                ))}
              </ul>
              {r.details.length > 0 && (
                <details className="mt-4 text-xs text-slate-500">
                  <summary className="cursor-pointer font-medium text-slate-700">Show details</summary>
                  <ul className="mt-2 space-y-0.5 font-mono">{r.details.map((d) => <li key={d}>{d}</li>)}</ul>
                </details>
              )}
            </section>
          </div>

          <aside className="asphalt h-fit space-y-4 rounded-3xl p-6 lg:sticky lg:top-24">
            <p className="eyebrow text-signal-400">Clean up</p>
            {total === 0 ? (
              <p className="text-slate-300">Nothing to clean. The database holds only the demo data.</p>
            ) : !confirming ? (
              <>
                <p className="text-slate-300"><b className="text-white">{total}</b> records will be removed or restored. The demo data stays.</p>
                <Button variant="signal" size="lg" className="w-full" onClick={() => setConfirming(true)}>Clean up test data</Button>
              </>
            ) : (
              <>
                <p className="text-slate-200">Are you sure? Test bookings, lots and accounts are deleted permanently.</p>
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)} disabled={busy}>Back</Button>
                  <Button className="flex-1 bg-rose-600 hover:bg-rose-700" onClick={clean} disabled={busy}>{busy ? "Cleaning…" : "Yes, clean"}</Button>
                </div>
              </>
            )}
            <p className="font-mono text-[10px] leading-relaxed text-ink-400">Records are matched by the creation time stored in each MongoDB ObjectId, compared with the seed marker in the audit log.</p>
          </aside>
        </div>
      )}
    </div>
  );
}
