import type { Document } from "mongodb";
import { requireUser } from "@/lib/auth";
import { STATUSES } from "@/lib/config";
import { cols } from "@/lib/db";
import { handle, oid, ok } from "@/lib/http";
import { sweepExpired } from "@/lib/reservations";
import { pkDate, addMinutes } from "@/lib/time";

// GET /api/admin/reservations?status=&lotId=&q=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=1
export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  await sweepExpired();
  const sp = new URL(req.url).searchParams;
  const match: Document = {};
  const status = sp.get("status");
  if (status && (STATUSES as readonly string[]).includes(status)) match.status = status;
  const kind = sp.get("kind");
  if (kind === "booking" || kind === "maintenance") match.kind = kind;
  if (sp.get("lotId")) match.lotId = oid(sp.get("lotId"), "lot id");
  const q = sp.get("q")?.trim().toUpperCase();
  if (q) match.$or = [{ bookingCode: q }, { plateNumber: q }, { slotCode: q }];
  const from = sp.get("from");
  const to = sp.get("to");
  if (from || to) {
    match.startTime = {};
    if (from) match.startTime.$gte = pkDate(from);
    if (to) match.startTime.$lt = addMinutes(pkDate(to), 24 * 60);
  }
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const size = 25;
  const { reservations } = await cols();
  const [res] = await reservations
    .aggregate([
      { $match: match },
      { $sort: { startTime: -1 } },
      {
        $facet: {
          total: [{ $count: "n" }],
          rows: [
            { $skip: (page - 1) * size },
            { $limit: size },
            { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user", pipeline: [{ $project: { name: 1, email: 1 } }] } },
            { $lookup: { from: "parkingLots", localField: "lotId", foreignField: "_id", as: "lot", pipeline: [{ $project: { name: 1 } }] } },
            { $set: { user: { $first: "$user" }, lot: { $first: "$lot" } } },
          ],
        },
      },
    ])
    .toArray();
  return ok({ total: res.total[0]?.n ?? 0, page, size, rows: res.rows });
});
