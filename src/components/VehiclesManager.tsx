"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Alert, Button, Card, Empty, Field, Input, Select } from "./ui";
import { CarTop } from "./SlotGrid";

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
          <Card key={v._id} className="card-lift flex items-center justify-between rounded-3xl">
            <div className="flex items-center gap-4">
              <span className="asphalt grid h-16 w-12 place-items-center rounded-xl">
                <CarTop color={v.type === "ev" ? "#15ad6c" : "#ffcc1a"} bike={v.type === "bike"} className="h-12 w-7" />
              </span>
              <div>
                <p className="plate text-lg">{v.plateNumber}</p>
                <p className="mt-1 text-sm text-slate-600">{[v.make, v.colour, v.type === "ev" ? "Electric" : v.type === "bike" ? "Motorbike" : "Car"].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <Button variant="danger" size="sm" onClick={() => remove(v._id)}>Remove</Button>
          </Card>
        ))}
      </div>
      <Card className="h-fit rounded-3xl">
        <h2 className="mb-4 text-xl font-bold">Add a vehicle</h2>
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
          <Button type="submit" variant="signal" className="w-full">Add vehicle</Button>
        </form>
      </Card>
    </div>
  );
}
