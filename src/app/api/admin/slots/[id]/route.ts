import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { SLOT_TYPES } from "@/lib/config";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";
import { audit } from "@/lib/notify";
import { deleteSlot } from "@/lib/deletes";

const Patch = z.object({
  status: z.enum(["active", "maintenance"]).optional(),
  type: z.enum(SLOT_TYPES).optional(),
  pricePerHour: z.coerce.number().min(0).max(10000).optional(),
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser("admin");
  const { id } = await ctx.params;
  const b = Patch.parse(await req.json());
  const { slots } = await cols();
  const slotId = oid(id, "slot id");
  const before = await slots.findOneAndUpdate({ _id: slotId }, { $set: b });
  if (!before) throw new ApiError(404, "Slot not found.");
  await audit(user._id, "update_slot", "slot", slotId, { code: before.code, ...b });
  return ok({ ok: true });
});

// DELETE ?preview=1 -> what would be removed, without removing it
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("admin");
  const { id } = await ctx.params;
  const preview = new URL(req.url).searchParams.get("preview") === "1";
  return ok(await deleteSlot(admin, oid(id, "slot id"), preview));
});
