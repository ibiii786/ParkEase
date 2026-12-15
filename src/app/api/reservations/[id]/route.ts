import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const { reservations } = await cols();
  const [r] = await reservations
    .aggregate([
      { $match: { _id: oid(id) } },
      { $lookup: { from: "parkingLots", localField: "lotId", foreignField: "_id", as: "lot" } },
      { $lookup: { from: "vehicles", localField: "vehicleId", foreignField: "_id", as: "vehicle" } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user", pipeline: [{ $project: { name: 1, phone: 1 } }] } },
      { $set: { lot: { $first: "$lot" }, vehicle: { $first: "$vehicle" }, user: { $first: "$user" } } },
    ])
    .toArray();
  if (!r) throw new ApiError(404, "Reservation not found.");
  if (user.role === "driver" && !r.userId.equals(user._id)) throw new ApiError(403, "Not your booking.");
  return ok(r);
});
