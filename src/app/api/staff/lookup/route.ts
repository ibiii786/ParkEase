import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, ok } from "@/lib/http";

// GET /api/staff/lookup?q=PK-ABC123 or a plate number
export const GET = handle(async (req: Request) => {
  const user = await requireUser("attendant", "admin");
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toUpperCase();
  if (q.length < 2) return ok([]);
  const { reservations } = await cols();
  const filter: Record<string, unknown> = {
    kind: "booking",
    $or: [{ bookingCode: q }, { plateNumber: q.replace(/\s+/g, "-") }, { plateNumber: q }],
  };
  if (user.role === "attendant" && user.assignedLotId) filter.lotId = user.assignedLotId;
  const rows = await reservations
    .aggregate([
      { $match: filter },
      { $sort: { startTime: -1 } },
      { $limit: 10 },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user", pipeline: [{ $project: { name: 1, phone: 1 } }] } },
      { $lookup: { from: "parkingLots", localField: "lotId", foreignField: "_id", as: "lot", pipeline: [{ $project: { name: 1 } }] } },
      { $set: { user: { $first: "$user" }, lot: { $first: "$lot" } } },
      { $project: { statusHistory: 0 } },
    ])
    .toArray();
  return ok(rows);
});
