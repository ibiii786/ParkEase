import { BLOCKING_STATUSES } from "@/lib/config";
import { cols } from "@/lib/db";
import { handle, oid, ok } from "@/lib/http";
import { addMinutes, pkDate, pkParts } from "@/lib/time";

// GET /api/slots/:id/timeline?date=2026-12-20 -> that day's busy ranges (no personal data)
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const date = new URL(req.url).searchParams.get("date") ?? pkParts(new Date()).dateKey;
  const dayStart = pkDate(date);
  const dayEnd = addMinutes(dayStart, 24 * 60);
  const { reservations } = await cols();
  const rows = await reservations
    .find(
      { slotId: oid(id, "slot id"), status: { $in: [...BLOCKING_STATUSES] }, startTime: { $lt: dayEnd }, endTime: { $gt: dayStart } },
      { projection: { startTime: 1, endTime: 1, kind: 1, status: 1 } },
    )
    .sort({ startTime: 1 })
    .toArray();
  return ok({ dayStart, dayEnd, busy: rows.map((r) => ({ start: r.startTime, end: r.endTime, kind: r.kind, status: r.status })) });
});
