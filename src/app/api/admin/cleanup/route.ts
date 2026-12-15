import { requireUser } from "@/lib/auth";
import { cleanupTestData } from "@/lib/cleanup";
import { handle, ok } from "@/lib/http";
import { audit } from "@/lib/notify";

// GET  -> preview: what counts as test data right now (changes nothing)
export const GET = handle(async () => {
  await requireUser("admin");
  return ok(await cleanupTestData(false));
});

// POST -> remove all test data and put changed demo data back
export const POST = handle(async () => {
  const admin = await requireUser("admin");
  const report = await cleanupTestData(true);
  await audit(admin._id, "cleanup_test_data", "database", null, { added: report.added, restored: report.restored });
  return ok(report);
});
