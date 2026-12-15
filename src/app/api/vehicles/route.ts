import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { VEHICLE_TYPES } from "@/lib/config";
import { cols } from "@/lib/db";
import { ApiError, handle, ok } from "@/lib/http";

const Body = z.object({
  plateNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,15}$/, "Use letters, digits and dashes, e.g. LEA-1234"),
  type: z.enum(VEHICLE_TYPES),
  make: z.string().trim().max(40).optional(),
  colour: z.string().trim().max(20).optional(),
});

export const GET = handle(async () => {
  const user = await requireUser();
  const { vehicles } = await cols();
  return ok(await vehicles.find({ userId: user._id }).sort({ createdAt: 1 }).toArray());
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const b = Body.parse(await req.json());
  const { vehicles } = await cols();
  const doc = { _id: new ObjectId(), userId: user._id, ...b, createdAt: new Date() };
  try {
    await vehicles.insertOne(doc); // unique index on plateNumber rejects duplicates
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new ApiError(409, `${b.plateNumber} is already registered.`);
    throw e;
  }
  return ok(doc, 201);
});
