import { requireUser } from "@/lib/auth";
import { cols } from "@/lib/db";
import { handle, ok } from "@/lib/http";

export const GET = handle(async () => {
  const user = await requireUser();
  const { notifications } = await cols();
  const [items, unread] = await Promise.all([
    notifications.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).toArray(),
    notifications.countDocuments({ userId: user._id, read: false }),
  ]);
  return ok({ items, unread });
});

// PATCH -> mark all as read
export const PATCH = handle(async () => {
  const user = await requireUser();
  const { notifications } = await cols();
  await notifications.updateMany({ userId: user._id, read: false }, { $set: { read: true } });
  return ok({ ok: true });
});
