import { MongoClient, type Db } from "mongodb";
import type {
  AuditDoc,
  HoldDoc,
  LotDoc,
  NotificationDoc,
  ReservationDoc,
  SlotDoc,
  UserDoc,
  VehicleDoc,
} from "./types";

// On Vercel every request may run in a fresh serverless function, but warm
// functions reuse the module scope. Caching the client on globalThis means we
// open one connection pool per warm instance instead of one per request.
const globalForMongo = globalThis as unknown as { _mongoClient?: Promise<MongoClient> };

function getClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local and fill it in.");
  if (!globalForMongo._mongoClient) {
    globalForMongo._mongoClient = new MongoClient(uri, {
      maxPoolSize: 10,
      appName: "parkease",
    }).connect();
  }
  return globalForMongo._mongoClient;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db(process.env.MONGODB_DB || "parkease");
}

export async function getMongoClient(): Promise<MongoClient> {
  return getClient();
}

/** Typed handles to every collection. */
export async function cols() {
  const db = await getDb();
  return {
    db,
    users: db.collection<UserDoc>("users"),
    vehicles: db.collection<VehicleDoc>("vehicles"),
    lots: db.collection<LotDoc>("parkingLots"),
    slots: db.collection<SlotDoc>("slots"),
    reservations: db.collection<ReservationDoc>("reservations"),
    holds: db.collection<HoldDoc>("holds"),
    notifications: db.collection<NotificationDoc>("notifications"),
    audit: db.collection<AuditDoc>("auditLogs"),
  };
}
