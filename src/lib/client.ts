export class ClientApiError extends Error {
  constructor(public status: number, message: string, public data: Record<string, unknown>) {
    super(message);
  }
}

/** fetch() wrapper for the browser: JSON in, JSON out, throws ClientApiError with the server's message. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ClientApiError(res.status, data?.error ?? `Request failed (${res.status})`, data ?? {});
  return data as T;
}

/** Build an ISO timestamp from a Pakistan-time date ("2026-12-20") and time ("14:30"). */
export function pkIso(date: string, hhmm: string) {
  return new Date(`${date}T${hhmm}:00+05:00`).toISOString();
}

/** Today's date in Pakistan time, optionally shifted by n days. */
export function pkDateKey(offsetDays = 0) {
  return new Date(Date.now() + 5 * 3600e3 + offsetDays * 864e5).toISOString().slice(0, 10);
}

export function pkNowMinutes() {
  const d = new Date(Date.now() + 5 * 3600e3);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export const minToHhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-PK")}`;
