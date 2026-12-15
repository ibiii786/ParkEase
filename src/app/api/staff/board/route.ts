import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";
import { sweepExpired } from "@/lib/reservations";
import { addMinutes, pkStartOfDay } from "@/lib/time";

// GET /api/staff/board?lotId= -> today's bookings for one lot, for the attendant screen
export const GET = handle(async (req: Request) => {
  const user = await requireUser("attendant", "admin");
  const param = new URL(req.url).searchParams.get("lotId");
  const lotId = user.role === "attendant" && user.assignedLotId ? user.assignedLotId : param ? oid(param, "lot id") : null;
  if (!lotId) throw new ApiError(400, "Choose a parking lot.");
  await sweepExpired();
  const dayStart = pkStartOfDay(new Date());
  const dayEnd = addMinutes(dayStart, 24 * 60);
  const { reservations } = await cols();
  const rows = await reservations
    .aggregate([
      {
        $match: {
          lotId,
          kind: "booking",
          $or: [
            { startTime: { $lt: dayEnd }, endTime: { $gt: dayStart } },
            { status: "checked_in" }, // still parked from an earlier day
          ],
        },
      },
      { $sort: { startTime: 1 } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user", pipeline: [{ $project: { name: 1, phone: 1 } }] } },
      { $set: { user: { $first: "$user" } } },
      { $project: { statusHistory: 0 } },
    ])
    .toArray();
  return ok({ lotId, rows });
});
