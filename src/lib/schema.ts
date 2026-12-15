import type { Db, IndexDescription } from "mongodb";
import { ROLES, SLOT_TYPES, STATUSES, VEHICLE_TYPES } from "./config";

/**
 * Database-level rules. MongoDB rejects any insert/update that breaks them,
 * no matter which code path (or mongosh session) wrote the document.
 */
export const validators: Record<string, object> = {
  users: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "email", "passwordHash", "role", "createdAt"],
      properties: {
        name: { bsonType: "string", minLength: 2, maxLength: 80 },
        email: { bsonType: "string", pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$" },
        passwordHash: { bsonType: "string", minLength: 20 },
        role: { enum: [...ROLES] },
        createdAt: { bsonType: "date" },
      },
    },
  },
  vehicles: {
    $jsonSchema: {
      bsonType: "object",
      required: ["userId", "plateNumber", "type"],
      properties: {
        userId: { bsonType: "objectId" },
        plateNumber: { bsonType: "string", minLength: 2, maxLength: 15 },
        type: { enum: [...VEHICLE_TYPES] },
      },
    },
  },
  parkingLots: {
    $jsonSchema: {
      bsonType: "object",
      required: ["name", "address", "city", "location", "openingHours", "floors", "isActive"],
      properties: {
        name: { bsonType: "string", minLength: 2 },
        location: {
          bsonType: "object",
          required: ["type", "coordinates"],
          properties: {
            type: { enum: ["Point"] },
            coordinates: { bsonType: "array", minItems: 2, maxItems: 2, items: { bsonType: ["double", "int"] } },
          },
        },
        floors: {
          bsonType: "array",
          minItems: 1,
          items: { bsonType: "object", required: ["code", "name"] },
        },
        isActive: { bsonType: "bool" },
      },
    },
  },
  slots: {
    $jsonSchema: {
      bsonType: "object",
      required: ["lotId", "floor", "code", "type", "pricePerHour", "status", "position"],
      properties: {
        lotId: { bsonType: "objectId" },
        code: { bsonType: "string" },
        type: { enum: [...SLOT_TYPES] },
        pricePerHour: { bsonType: ["int", "double"], minimum: 0 },
        status: { enum: ["active", "maintenance"] },
      },
    },
  },
  reservations: {
    // $jsonSchema for shape, $expr for a rule across two fields.
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          required: ["bookingCode", "kind", "userId", "lotId", "slotId", "startTime", "endTime", "status", "statusHistory"],
          properties: {
            kind: { enum: ["booking", "maintenance"] },
            userId: { bsonType: "objectId" },
            lotId: { bsonType: "objectId" },
            slotId: { bsonType: "objectId" },
            startTime: { bsonType: "date" },
            endTime: { bsonType: "date" },
            status: { enum: [...STATUSES] },
            statusHistory: { bsonType: "array" },
          },
        },
      },
      { $expr: { $gt: ["$endTime", "$startTime"] } },
    ],
  },
  holds: {
    $jsonSchema: {
      bsonType: "object",
      required: ["slotId", "userId", "startTime", "endTime", "expiresAt"],
      properties: { expiresAt: { bsonType: "date" } },
    },
  },
};

export const indexes: Record<string, IndexDescription[]> = {
  users: [{ key: { email: 1 }, name: "email_unique", unique: true }],
  vehicles: [
    { key: { plateNumber: 1 }, name: "plate_unique", unique: true },
    { key: { userId: 1 }, name: "by_user" },
  ],
  parkingLots: [
    { key: { location: "2dsphere" }, name: "location_2dsphere" },
    { key: { name: "text", address: "text", city: "text" }, name: "lot_text" },
  ],
  slots: [{ key: { lotId: 1, code: 1 }, name: "lot_code_unique", unique: true }],
  reservations: [
    // The overlap check: { slotId, startTime < end, endTime > start } on active rows only.
    // A partial index keeps it small: cancelled/completed history is not indexed here.
    {
      key: { slotId: 1, startTime: 1, endTime: 1 },
      name: "overlap_check",
      partialFilterExpression: { status: { $in: ["confirmed", "checked_in"] } },
    },
    { key: { lotId: 1, startTime: 1 }, name: "lot_window" },
    { key: { userId: 1, startTime: -1 }, name: "user_history" },
    { key: { bookingCode: 1 }, name: "code_unique", unique: true },
    { key: { plateNumber: 1, startTime: -1 }, name: "by_plate" },
    { key: { status: 1, startTime: 1 }, name: "status_start" },
  ],
  holds: [
    { key: { expiresAt: 1 }, name: "ttl_expire", expireAfterSeconds: 0 },
    { key: { slotId: 1, expiresAt: 1 }, name: "slot_holds" },
  ],
  notifications: [
    { key: { createdAt: 1 }, name: "ttl_30_days", expireAfterSeconds: 60 * 60 * 24 * 30 },
    { key: { userId: 1, read: 1, createdAt: -1 }, name: "user_inbox" },
  ],
  auditLogs: [{ key: { at: -1 }, name: "recent" }],
};

/** Create collections with validators (or update them) and build all indexes. Safe to run repeatedly. */
export async function ensureSchema(db: Db, log: (msg: string) => void = () => {}) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  const names = new Set([...Object.keys(validators), ...Object.keys(indexes)]);

  for (const name of names) {
    const validator = validators[name];
    if (!existing.has(name)) {
      await db.createCollection(name, validator ? { validator, validationLevel: "strict", validationAction: "error" } : {});
      log(`created ${name}${validator ? " (with validator)" : ""}`);
    } else if (validator) {
      try {
        await db.command({ collMod: name, validator, validationLevel: "strict", validationAction: "error" });
        log(`updated validator on ${name}`);
      } catch (e) {
        log(`could not update validator on ${name} (${(e as Error).message}). Give the DB user the Atlas admin role, or drop the collection and re-run.`);
      }
    }
    const idx = indexes[name];
    if (idx?.length) {
      await db.collection(name).createIndexes(idx);
      log(`  indexes: ${idx.map((i) => i.name).join(", ")}`);
    }
  }
}
