"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Alert, Button, Card, Field, Input } from "./ui";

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
    <div className="mx-auto max-w-sm">
      <h1 className="mb-1 text-2xl font-semibold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="mb-6 text-sm text-slate-600">{mode === "login" ? "Log in to book and manage your parking." : "Sign up as a driver to start reserving slots."}</p>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && (
            <>
              <Field label="Full name"><Input required value={form.name} onChange={set("name")} autoComplete="name" /></Field>
              <Field label="Phone (optional)"><Input value={form.phone} onChange={set("phone")} placeholder="03xx xxxxxxx" autoComplete="tel" /></Field>
            </>
          )}
          <Field label="Email"><Input required type="email" value={form.email} onChange={set("email")} autoComplete="email" /></Field>
          <Field label="Password" hint={mode === "register" ? "At least 8 characters." : undefined}>
            <Input required type="password" value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}</Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">
        {mode === "login" ? <>New here? <Link className="text-emerald-700 underline" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></> : <>Already have an account? <Link className="text-emerald-700 underline" href="/login">Log in</Link></>}
      </p>
    </div>
  );
}
