import { dashboard } from "@/lib/analytics";
import { requireUser } from "@/lib/auth";
import { handle, oid, ok } from "@/lib/http";

export const GET = handle(async (req: Request) => {
  await requireUser("admin");
  const sp = new URL(req.url).searchParams;
  const days = Math.min(365, Math.max(1, Number(sp.get("days")) || 30));
  const lotId = sp.get("lotId") ? oid(sp.get("lotId"), "lot id") : null;
  return ok(await dashboard({ days, lotId }));
});
