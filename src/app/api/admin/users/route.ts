import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, ok } from "@/lib/http";

// Users with their booking counts ($lookup with a pipeline + $size).
export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const { users } = await cols();
  const esc = q?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rows = await users
    .aggregate([
      { $match: esc ? { $or: [{ name: { $regex: esc, $options: "i" } }, { email: { $regex: esc, $options: "i" } }] } : {} },
      { $sort: { createdAt: -1 } },
      { $limit: 200 },
      { $lookup: { from: "reservations", localField: "_id", foreignField: "userId", as: "b", pipeline: [{ $match: { kind: "booking" } }, { $project: { _id: 1 } }] } },
      { $set: { bookings: { $size: "$b" } } },
      { $project: { passwordHash: 0, b: 0 } },
    ])
    .toArray();
  return ok(rows);
});
