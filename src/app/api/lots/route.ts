import { handle, ok } from "@/lib/http";
import { listLots } from "@/lib/lots";

// GET /api/lots?q=blue  or  /api/lots?near=73.05,33.70
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const q = sp.get("q")?.trim() || undefined;
  const nearRaw = sp.get("near");
  let near: [number, number] | undefined;
  if (nearRaw) {
    const [lng, lat] = nearRaw.split(",").map(Number);
    if (Number.isFinite(lng) && Number.isFinite(lat)) near = [lng, lat];
  }
  return ok(await listLots({ q, near }));
});
