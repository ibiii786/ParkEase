import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, oid, ok } from "@/lib/http";
import { placeHold } from "@/lib/reservations";

const Body = z.object({ slotId: z.string(), start: z.coerce.date(), end: z.coerce.date() });

// Hold a slot for a few minutes while the driver confirms. The TTL index deletes it afterwards.
export const POST = handle(async (req: Request) => {
  const user = await requireUser("driver", "admin");
  const b = Body.parse(await req.json());
  return ok(await placeHold(user, oid(b.slotId, "slot id"), b.start, b.end), 201);
});

export const DELETE = handle(async () => {
  const user = await requireUser();
  const { holds } = await cols();
  await holds.deleteMany({ userId: user._id });
  return ok({ ok: true });
});
