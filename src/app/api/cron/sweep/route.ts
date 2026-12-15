import { ApiError, handle, ok } from "@/lib/http";
import { sweepExpired } from "@/lib/reservations";

// Called every 15 minutes by the GitHub Actions workflow (.github/workflows/cron.yml).
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new ApiError(401, "Unauthorized");
  return ok({ at: new Date(), ...(await sweepExpired()) });
});
