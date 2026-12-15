import { ObjectId } from "mongodb";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, ok } from "@/lib/http";
import { listLots } from "@/lib/lots";
import { audit } from "@/lib/notify";
import { generateSlots } from "@/lib/layout";

const hhmm = z.string().regex(/^([01]\d|2[0-4]):[0-5]\d$/, "Use HH:MM");

const Body = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(60),
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  open: hhmm.default("07:00"),
  close: hhmm.default("23:00"),
  is24h: z.boolean().default(false),
  amenities: z.array(z.string()).default([]),
  peak: z.object({ from: hhmm, to: hhmm, multiplier: z.coerce.number().min(1).max(5) }).nullable().default(null),
  floors: z
    .array(
      z.object({
        code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/),
        name: z.string().trim().min(1).max(40),
        rows: z.coerce.number().int().min(1).max(10),
        cols: z.coerce.number().int().min(1).max(20),
        pricePerHour: z.coerce.number().min(0).max(10000),
      }),
    )
    .min(1)
    .max(8),
});

export const GET = handle(async () => {
  await requireUser("admin");
  return ok(await listLots({ includeInactive: true }));
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser("admin");
  const b = Body.parse(await req.json());
  const { lots, slots } = await cols();
  const _id = new ObjectId();
  await lots.insertOne({
    _id,
    name: b.name,
    address: b.address,
    city: b.city,
    location: { type: "Point", coordinates: [b.lng, b.lat] },
    openingHours: { open: b.open, close: b.close, is24h: b.is24h },
    floors: b.floors.map((f) => ({ code: f.code, name: f.name })),
    amenities: b.amenities,
    peak: b.peak,
    isActive: true,
    createdAt: new Date(),
  });
  const docs = b.floors.flatMap((f) => generateSlots(_id, f));
  await slots.insertMany(docs);
  await audit(user._id, "create_lot", "parkingLot", _id, { name: b.name, slots: docs.length });
  return ok({ _id, slots: docs.length }, 201);
});
