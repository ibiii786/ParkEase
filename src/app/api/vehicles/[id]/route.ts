import { requireUser } from "@/lib/auth";
import { BLOCKING_STATUSES } from "@/lib/config";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";

export const DELETE = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const user = await requireUser();
  const { vehicles, reservations } = await cols();
  const vid = oid(id, "vehicle id");
  const inUse = await reservations.countDocuments({ vehicleId: vid, status: { $in: [...BLOCKING_STATUSES] } });
  if (inUse) throw new ApiError(400, "This vehicle has active bookings. Cancel them first.");
  const r = await vehicles.deleteOne({ _id: vid, userId: user._id });
  if (!r.deletedCount) throw new ApiError(404, "Vehicle not found.");
  return ok({ ok: true });
});
