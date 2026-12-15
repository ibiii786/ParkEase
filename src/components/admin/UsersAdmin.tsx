"use client";

import { useCallback, useEffect, useState } from "react";
import { DeleteButton } from "./DeleteButton";
import { api } from "@/lib/client";
import { Alert, Input, PageTitle, Select } from "../ui";

interface User { _id: string; name: string; email: string; phone?: string; role: string; assignedLotId?: string | null; bookings: number; createdAt: string }

export function UsersAdmin({ lots }: { lots: { _id: string; name: string }[] }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const load = useCallback(() => { api<User[]>(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(setUsers).catch((e) => setMsg({ kind: "error", text: e.message })); }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  async function update(u: User, body: Record<string, unknown>) {
    try {
      await api(`/api/admin/users/${u._id}`, { method: "PATCH", body });
      setMsg({ kind: "success", text: `Updated ${u.name}.` });
      load();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    }
  }

  return (
    <div className="space-y-4">
      <PageTitle eyebrow="Admin" title="Users" sub="Change roles, assign attendants to a parking lot, or delete accounts with their vehicles and bookings." right={<Input placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />} />
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 eyebrow text-left text-slate-500"><tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Bookings</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Assigned lot</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-t border-slate-100">
                <td className="px-3 py-2 font-medium">{u.name}</td>
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2">{u.bookings}</td>
                <td className="px-3 py-2">
                  <Select value={u.role} onChange={(e) => update(u, { role: e.target.value })} className="w-32 py-1">
                    <option value="driver">driver</option><option value="attendant">attendant</option><option value="admin">admin</option>
                  </Select>
                </td>
                <td className="px-3 py-2">
                  {u.role === "attendant" ? (
                    <Select value={u.assignedLotId ?? ""} onChange={(e) => update(u, { assignedLotId: e.target.value || null })} className="w-52 py-1">
                      <option value="">All lots</option>{lots.map((l) => <option key={l._id} value={l._id}>{l.name}</option>)}
                    </Select>
                  ) : <span className="text-slate-400">—</span>}
                </td>
                <td className="px-3 py-2 text-right">
                  <DeleteButton url={`/api/admin/users/${u._id}`} noun="account" onDeleted={(r) => { setMsg({ kind: "success", text: `Deleted ${r.label} with ${r.vehicles} vehicle(s) and ${r.bookings} booking(s).` }); load(); }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
