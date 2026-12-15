import { currentUser } from "@/lib/auth";
import { handle, ok } from "@/lib/http";

export const GET = handle(async () => {
  const u = await currentUser();
  return ok(u ? { id: u.id, name: u.name, email: u.email, role: u.role, assignedLotId: u.assignedLotId } : null);
});
