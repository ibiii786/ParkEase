import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, oid, ok } from "@/lib/http";
import { createReservation, sweepExpired } from "@/lib/reservations";

const Body = z.object({
  slotId: z.string(),
  vehicleId: z.string(),
  start: z.coerce.date(),
  end: z.coerce.date(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser("driver", "admin");
  const b = Body.parse(await req.json());
  await sweepExpired();
  const r = await createReservation(user, {
    slotId: oid(b.slotId, "slot id"),
    vehicleId: oid(b.vehicleId, "vehicle id"),
    start: b.start,
    end: b.end,
  });
  return ok(r, 201);
});

// GET /api/reservations -> the logged-in driver's bookings, with lot name ($lookup)
export const GET = handle(async () => {
  const user = await requireUser();
  await sweepExpired();
  const { reservations } = await cols();
  const rows = await reservations
    .aggregate([
      { $match: { userId: user._id, kind: "booking" } },
      { $sort: { startTime: -1 } },
      { $limit: 100 },
      { $lookup: { from: "parkingLots", localField: "lotId", foreignField: "_id", as: "lot", pipeline: [{ $project: { name: 1, address: 1 } }] } },
      { $set: { lot: { $first: "$lot" } } },
      { $project: { statusHistory: 0 } },
    ])
    .toArray();
  return ok(rows);
});
