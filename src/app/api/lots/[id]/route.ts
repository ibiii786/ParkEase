import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const { lots } = await cols();
  const lot = await lots.findOne({ _id: oid(id, "lot id") });
  if (!lot) throw new ApiError(404, "Parking lot not found.");
  return ok(lot);
});
