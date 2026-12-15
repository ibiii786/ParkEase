import { ObjectId } from "mongodb";
import { cols } from "./db";

export async function notify(userIds: ObjectId[], type: string, message: string) {
  if (!userIds.length) return;
  const { notifications } = await cols();
  const createdAt = new Date();
  await notifications.insertMany(
    userIds.map((userId) => ({ _id: new ObjectId(), userId, type, message, read: false, createdAt })),
  );
}

export async function audit(
  actorId: ObjectId | null,
  action: string,
  entity: string,
  entityId: ObjectId | null,
  details?: Record<string, unknown>,
) {
  const { audit } = await cols();
  await audit.insertOne({ _id: new ObjectId(), actorId, action, entity, entityId, details, at: new Date() });
}
