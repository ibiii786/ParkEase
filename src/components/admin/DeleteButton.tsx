"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import type { DeleteReport } from "@/lib/deletes";
import { Alert, Button } from "../ui";

/**
 * Delete with a safety step: first asks the server what would be removed (?preview=1),
 * shows it in a dialog, and only deletes after the admin confirms.
 */
export function DeleteButton({
  url,
  noun,
  onDeleted,
  label = "Delete",
  size = "sm",
  className,
}: {
  url: string;
  noun: string;
  onDeleted: (r: DeleteReport) => void;
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const [preview, setPreview] = useState<DeleteReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    setBusy(true);
    try {
      setPreview(await api<DeleteReport>(`${url}?preview=1`, { method: "DELETE" }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    try {
      const r = await api<DeleteReport>(url, { method: "DELETE" });
      setPreview(null);
      onDeleted(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const lines = preview
    ? [
        preview.slots !== undefined && `${preview.slots} slot${preview.slots === 1 ? "" : "s"}`,
        preview.vehicles !== undefined && `${preview.vehicles} vehicle${preview.vehicles === 1 ? "" : "s"}`,
        noun !== "booking" && noun !== "maintenance block" && `${preview.bookings.toLocaleString()} booking${preview.bookings === 1 ? "" : "s"} (with their history)`,
      ].filter(Boolean)
    : [];

  return (
    <>
      <Button type="button" variant="danger" size={size} onClick={open} disabled={busy} className={className}>
        {busy && !preview ? "…" : label}
      </Button>
      {error && !preview && <span className="ml-2 text-xs text-rose-700">{error}</span>}

      {preview && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/60 p-4 backdrop-blur-sm" onClick={() => !busy && setPreview(null)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-md animate-rise overflow-hidden rounded-3xl bg-white text-left shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="hazard h-2" />
            <div className="p-6">
              <p className="eyebrow text-rose-600">Delete {noun}</p>
              <h2 className="mt-1 text-2xl font-extrabold">{preview.label}</h2>
              {lines.length > 0 && (
                <>
                  <p className="mt-4 text-sm text-slate-600">This also permanently removes:</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {lines.map((l) => <li key={String(l)} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />{l}</li>)}
                  </ul>
                </>
              )}
              {preview.upcoming > 0 && (
                <div className="mt-4">
                  <Alert kind="info">
                    {preview.upcoming} upcoming booking{preview.upcoming === 1 ? " is" : "s are"} still active.{" "}
                    {noun === "account" ? "They will be removed together with the account." : `The driver${preview.upcoming === 1 ? "" : "s"} will get a cancellation notification.`}
                  </Alert>
                </div>
              )}
              <p className="mt-4 text-sm font-medium text-rose-700">This can&apos;t be undone.</p>
              {error && <div className="mt-3"><Alert>{error}</Alert></div>}
              <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setPreview(null)} disabled={busy}>Keep it</Button>
                <Button onClick={confirm} disabled={busy} className="bg-rose-600 hover:bg-rose-700">{busy ? "Deleting…" : `Delete ${noun}`}</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
