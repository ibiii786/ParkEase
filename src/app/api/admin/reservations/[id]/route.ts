import { requireUser } from "@/lib/auth";
import { deleteReservation } from "@/lib/deletes";
import { handle, oid, ok } from "@/lib/http";

// DELETE ?preview=1 -> what would be removed, without removing it
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("admin");
  const { id } = await ctx.params;
  const preview = new URL(req.url).searchParams.get("preview") === "1";
  return ok(await deleteReservation(admin, oid(id, "reservation id"), preview));
});
