import { cols } from "@/lib/db";
import { PageTitle } from "@/components/ui";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const { audit } = await cols();
  const rows = await audit
    .aggregate([
      { $sort: { at: -1 } },
      { $limit: 100 },
      { $lookup: { from: "users", localField: "actorId", foreignField: "_id", as: "actor", pipeline: [{ $project: { name: 1, role: 1 } }] } },
      { $set: { actor: { $first: "$actor" } } },
    ])
    .toArray();
  return (
    <>
      <PageTitle eyebrow="Admin" title="Audit log" sub="The last 100 staff and admin actions." />
      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 eyebrow text-left text-slate-500"><tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Who</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r._id)} className="border-t border-slate-100 align-top">
                <td className="px-3 py-2 whitespace-nowrap">{fmtDateTime(r.at)}</td>
                <td className="px-3 py-2">{r.actor?.name ?? "system"}<span className="block text-xs text-slate-500">{r.actor?.role}</span></td>
                <td className="px-3 py-2 font-mono text-xs">{r.action}</td>
                <td className="px-3 py-2 font-mono text-xs text-slate-600">{r.details ? JSON.stringify(r.details) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
