import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ApiError, handle, oid, ok } from "@/lib/http";
import { cancelReservation, checkIn, checkOut, extendReservation } from "@/lib/reservations";

// POST /api/reservations/:id/cancel | extend | check-in | check-out
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string; action: string }> }) => {
  const { id, action } = await ctx.params;
  const rid = oid(id, "reservation id");
  const body = await req.json().catch(() => ({}));
  switch (action) {
    case "cancel": {
      const user = await requireUser();
      const { reason } = z.object({ reason: z.string().max(200).optional() }).parse(body);
      await cancelReservation(user, rid, reason);
      return ok({ ok: true });
    }
    case "extend": {
      const user = await requireUser();
      const { end } = z.object({ end: z.coerce.date() }).parse(body);
      return ok(await extendReservation(user, rid, end));
    }
    case "check-in": {
      const user = await requireUser("attendant", "admin");
      await checkIn(user, rid);
      return ok({ ok: true });
    }
    case "check-out": {
      const user = await requireUser("attendant", "admin");
      return ok(await checkOut(user, rid));
    }
    default:
      throw new ApiError(404, "Unknown action.");
  }
});
