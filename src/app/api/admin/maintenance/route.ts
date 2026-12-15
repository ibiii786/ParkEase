import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handle, oid, ok } from "@/lib/http";
import { createReservation } from "@/lib/reservations";

const Body = z.object({
  slotId: z.string(),
  start: z.coerce.date(),
  end: z.coerce.date(),
  force: z.boolean().default(false),
  note: z.string().trim().max(200).optional(),
});

// Block a slot for a time range. Goes through the same overlap-safe transaction as bookings.
export const POST = handle(async (req: Request) => {
  const user = await requireUser("admin");
  const b = Body.parse(await req.json());
  const r = await createReservation(user, {
    slotId: oid(b.slotId, "slot id"),
    start: b.start,
    end: b.end,
    kind: "maintenance",
    force: b.force,
    note: b.note || "Maintenance",
  });
  return ok(r, 201);
});
