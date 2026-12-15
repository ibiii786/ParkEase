import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ROLES } from "@/lib/config";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";
import { audit } from "@/lib/notify";
import { deleteUser } from "@/lib/deletes";

const Patch = z.object({ role: z.enum(ROLES).optional(), assignedLotId: z.string().nullable().optional() });

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("admin");
  const { id } = await ctx.params;
  const uid = oid(id, "user id");
  const b = Patch.parse(await req.json());
  if (uid.equals(admin._id) && b.role && b.role !== "admin") throw new ApiError(400, "You can't remove your own admin role.");
  const set: Record<string, unknown> = {};
  if (b.role) set.role = b.role;
  if (b.assignedLotId !== undefined) set.assignedLotId = b.assignedLotId ? oid(b.assignedLotId, "lot id") : null;
  const { users } = await cols();
  const r = await users.updateOne({ _id: uid }, { $set: set });
  if (!r.matchedCount) throw new ApiError(404, "User not found.");
  await audit(admin._id, "update_user", "user", uid, b);
  return ok({ ok: true });
});

// DELETE ?preview=1 -> what would be removed, without removing it
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("admin");
  const { id } = await ctx.params;
  const preview = new URL(req.url).searchParams.get("preview") === "1";
  return ok(await deleteUser(admin, oid(id, "user id"), preview));
});
