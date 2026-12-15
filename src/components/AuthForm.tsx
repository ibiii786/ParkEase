"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Alert, Button, Field, Input, Logo } from "./ui";
import { CarTop } from "./SlotGrid";

/** Seeded demo accounts (see README), shown so examiners can try every role. */
const DEMO = [
  { role: "Admin", email: "admin@parkease.test", note: "Dashboard, lots, users" },
  { role: "Attendant", email: "attendant@parkease.test", note: "Blue Area check-in desk" },
  { role: "Driver", email: "driver2@parkease.test", note: "Book a bay" },
];
const DEMO_PASSWORD = "Parkease@123";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const next = useSearchParams().get("next") || "";
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = mode === "login" ? { email: form.email, password: form.password } : form;
      const u = await api<{ role: string }>(`/api/auth/${mode}`, { body });
      const home = u.role === "admin" ? "/admin" : u.role === "attendant" ? "/staff" : "/";
      router.push(next.startsWith("/") ? next : home);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl animate-rise overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_40px_80px_-40px_rgb(14_18_24/0.5)] md:grid-cols-[1fr_1.05fr]">
      <div className="asphalt relative hidden flex-col justify-between overflow-hidden p-10 md:flex">
        <div className="flex items-center gap-2.5 font-display text-xl font-bold"><Logo />ParkEase</div>
        <div className="relative">
          <div className="mb-8 flex">
            {["#e5484d", null, "#3b82f6", "#f5a524"].map((c, i) => (
              <div key={i} className="grid h-24 w-16 place-items-center border-x-2 border-b-2 border-white/40">
                {c ? <CarTop color={c} className="h-[70px] w-[38px] rotate-180 drop-shadow-[0_6px_8px_rgb(0_0_0/0.6)]" /> : <span className="grid h-full w-full animate-glow place-items-center bg-signal-400/15 font-mono text-[10px] font-bold text-signal-300 outline outline-2 outline-signal-400">YOU</span>}
              </div>
            ))}
          </div>
          <h2 className="text-4xl font-extrabold leading-tight text-white">{mode === "login" ? <>Welcome back.<br /><span className="text-signal-400">Your bay missed you.</span></> : <>Never circle the<br /><span className="text-signal-400">block again.</span></>}</h2>
          <p className="mt-4 max-w-sm text-slate-400">Reserve a parking bay by the minute, get a QR pass and drive straight in.</p>
        </div>
        <div className="lane opacity-60" />
      </div>

      <div className="p-8 sm:p-12">
        <p className="eyebrow text-slate-500">{mode === "login" ? "Log in" : "Sign up · drivers"}</p>
        <h1 className="mt-2 text-3xl font-extrabold">{mode === "login" ? "Good to see you" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-slate-600">{mode === "login" ? "Log in to book and manage your parking." : "It takes 20 seconds. Then add your car and book."}</p>

        <form onSubmit={submit} className="mt-8 space-y-4">
          {mode === "register" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name"><Input required value={form.name} onChange={set("name")} autoComplete="name" /></Field>
              <Field label="Phone (optional)"><Input value={form.phone} onChange={set("phone")} placeholder="03xx xxxxxxx" autoComplete="tel" /></Field>
            </div>
          )}
          <Field label="Email"><Input required type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" /></Field>
          <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
            <Input required type="password" value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="••••••••" />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in →" : "Create account →"}</Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          {mode === "login" ? <>New here? <Link className="link" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></> : <>Already have an account? <Link className="link" href="/login">Log in</Link></>}
        </p>

        {mode === "login" && (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-4">
            <p className="eyebrow mb-3 text-slate-500">Demo accounts · one click to fill</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => setForm({ ...form, email: d.email, password: DEMO_PASSWORD })}
                  className={`rounded-xl border px-3 py-2 text-left transition hover:border-ink-900 ${form.email === d.email ? "border-ink-900 bg-signal-50" : "border-slate-200"}`}
                >
                  <p className="text-sm font-bold">{d.role}</p>
                  <p className="text-[11px] leading-tight text-slate-500">{d.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
