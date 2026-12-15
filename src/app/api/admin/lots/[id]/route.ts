import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { ApiError, handle, oid, ok } from "@/lib/http";
import { audit } from "@/lib/notify";
import { deleteLot } from "@/lib/deletes";

const hhmm = z.string().regex(/^([01]\d|2[0-4]):[0-5]\d$/, "Use HH:MM");
const Patch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(3).max(200).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  open: hhmm.optional(),
  close: hhmm.optional(),
  is24h: z.boolean().optional(),
  isActive: z.boolean().optional(),
  peak: z.object({ from: hhmm, to: hhmm, multiplier: z.coerce.number().min(1).max(5) }).nullable().optional(),
});

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("admin");
  const { id } = await ctx.params;
  const { lots, slots } = await cols();
  const lotId = oid(id, "lot id");
  const lot = await lots.findOne({ _id: lotId });
  if (!lot) throw new ApiError(404, "Lot not found.");
  const list = await slots.find({ lotId }).sort({ floor: 1, "position.row": 1, "position.col": 1 }).toArray();
  return ok({ lot, slots: list });
});

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser("admin");
  const { id } = await ctx.params;
  const b = Patch.parse(await req.json());
  const { lots } = await cols();
  const lotId = oid(id, "lot id");
  const set: Record<string, unknown> = {};
  for (const k of ["name", "address", "city", "isActive", "peak"] as const) if (b[k] !== undefined) set[k] = b[k];
  if (b.open) set["openingHours.open"] = b.open;
  if (b.close) set["openingHours.close"] = b.close;
  if (b.is24h !== undefined) set["openingHours.is24h"] = b.is24h;
  const r = await lots.updateOne({ _id: lotId }, { $set: set });
  if (!r.matchedCount) throw new ApiError(404, "Lot not found.");
  await audit(user._id, "update_lot", "parkingLot", lotId, set);
  return ok({ ok: true });
});

// DELETE ?preview=1 -> what would be removed, without removing it
export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("admin");
  const { id } = await ctx.params;
  const preview = new URL(req.url).searchParams.get("preview") === "1";
  return ok(await deleteLot(admin, oid(id, "lot id"), preview));
});
