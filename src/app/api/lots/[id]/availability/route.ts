import { currentUser } from "@/lib/auth";
import { handle, oid, ok, ApiError } from "@/lib/http";
import { availability, sweepExpired } from "@/lib/reservations";

// GET /api/lots/:id/availability?start=ISO&end=ISO
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const start = new Date(sp.get("start") ?? "");
  const end = new Date(sp.get("end") ?? "");
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || !(end > start)) throw new ApiError(400, "Give a valid start and end.");
  await sweepExpired(); // lazily release no-shows so the map is accurate
  const me = await currentUser();
  return ok(await availability(oid(id, "lot id"), start, end, me?._id));
});
