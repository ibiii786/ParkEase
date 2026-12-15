"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Alert, Button, Card, Empty, Field, Input, Select } from "./ui";

interface Vehicle { _id: string; plateNumber: string; type: string; make?: string; colour?: string }

export function VehiclesManager() {
  const [list, setList] = useState<Vehicle[] | null>(null);
  const [form, setForm] = useState({ plateNumber: "", type: "car", make: "", colour: "" });
  const [error, setError] = useState<string | null>(null);
  const load = () => api<Vehicle[]>("/api/vehicles").then(setList).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/vehicles", { body: form });
      setForm({ plateNumber: "", type: "car", make: "", colour: "" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  async function remove(id: string) {
    if (!confirm("Remove this vehicle?")) return;
    try {
      await api(`/api/vehicles/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        {list === null ? <p className="text-sm text-slate-500">Loading…</p> : list.length === 0 ? <Empty>No vehicles yet. Add one to start booking.</Empty> : list.map((v) => (
          <Card key={v._id} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">{v.type === "bike" ? "🏍" : v.type === "ev" ? "⚡" : "🚗"}</span>
              <div>
                <p className="font-mono font-semibold">{v.plateNumber}</p>
                <p className="text-sm text-slate-600">{[v.make, v.colour, v.type.toUpperCase()].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <Button variant="danger" size="sm" onClick={() => remove(v._id)}>Remove</Button>
          </Card>
        ))}
      </div>
      <Card className="h-fit">
        <h2 className="mb-3 font-semibold">Add a vehicle</h2>
        <form onSubmit={add} className="space-y-3">
          <Field label="Plate number"><Input required placeholder="LEA-1234" value={form.plateNumber} onChange={(e) => setForm({ ...form, plateNumber: e.target.value.toUpperCase() })} /></Field>
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="car">Car</option><option value="ev">Electric car</option><option value="bike">Motorbike</option>
            </Select>
          </Field>
          <Field label="Make (optional)"><Input placeholder="Honda Civic" value={form.make} onChange={(e) => setForm({ ...form, make: e.target.value })} /></Field>
          <Field label="Colour (optional)"><Input value={form.colour} onChange={(e) => setForm({ ...form, colour: e.target.value })} /></Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" className="w-full">Add vehicle</Button>
        </form>
      </Card>
    </div>
  );
}
