/* eslint-disable @typescript-eslint/no-explicit-any */
// npm run db:demo -> evidence for the report: validation, explain() plans, indexes, TTL.
import "./_env";
import { ObjectId } from "mongodb";
import { cols, getMongoClient } from "../src/lib/db";
import { addMinutes } from "../src/lib/time";

const line = (t: string) => console.log(`\n=== ${t} ${"=".repeat(Math.max(0, 70 - t.length))}`);

function summarise(plan: any) {
  const stages: string[] = [];
  let p = plan.queryPlanner.winningPlan;
  while (p) {
    stages.push(p.stage + (p.indexName ? `(${p.indexName})` : ""));
    p = p.inputStage ?? p.queryPlan?.inputStage ?? (p.queryPlan && p.queryPlan !== p ? p.queryPlan : undefined);
    if (p && stages.length > 6) break;
  }
  const es = plan.executionStats;
  return { plan: stages.join(" <- "), returned: es.nReturned, keysExamined: es.totalKeysExamined, docsExamined: es.totalDocsExamined, ms: es.executionTimeMillis };
}

async function main() {
  const c = await cols();

  line("1. Schema validation ($jsonSchema + $expr)");
  try {
    await c.reservations.insertOne({ _id: new ObjectId(), bookingCode: "BAD-1", kind: "booking", userId: new ObjectId(), lotId: new ObjectId(), slotId: new ObjectId(),
      startTime: new Date("2026-12-20T10:00:00Z"), endTime: new Date("2026-12-20T09:00:00Z"), status: "confirmed", statusHistory: [] } as never);
    console.log("Inserted (unexpected!)");
  } catch (e: any) {
    console.log(`Rejected an insert whose endTime is before startTime: code ${e.code} (${e.codeName ?? e.message})`);
  }
  try {
    await c.slots.insertOne({ _id: new ObjectId(), lotId: new ObjectId(), floor: "X", code: "X-1", type: "helicopter", pricePerHour: -5, status: "active", position: { row: 0, col: 0 } } as never);
  } catch (e: any) {
    console.log(`Rejected a slot with type "helicopter" and a negative price: code ${e.code} (${e.codeName ?? e.message})`);
  }

  line("2. Overlap query: index scan vs collection scan");
  const sample = await c.reservations.findOne({ status: "confirmed" });
  if (sample) {
    const start = sample.startTime;
    const end = addMinutes(start, 60);
    const q = { slotId: sample.slotId, status: { $in: ["confirmed", "checked_in"] }, startTime: { $lt: end }, endTime: { $gt: start } };
    const withIdx = await c.reservations.find(q as never).explain("executionStats");
    const noIdx = await c.reservations.find(q as never).hint({ $natural: 1 }).explain("executionStats");
    console.log("Query:", JSON.stringify(q));
    console.log("With the overlap_check index:", summarise(withIdx));
    console.log("Forced collection scan:      ", summarise(noIdx));
    console.log(`Total reservations in collection: ${await c.reservations.estimatedDocumentCount()}`);
  }

  line("3. Indexes per collection");
  for (const name of ["reservations", "slots", "parkingLots", "users", "vehicles", "holds", "notifications"]) {
    const idx = await c.db.collection(name).indexes();
    console.log(`${name}: ${idx.map((i) => `${i.name}${i.unique ? " [unique]" : ""}${i.expireAfterSeconds !== undefined ? ` [TTL ${i.expireAfterSeconds}s]` : ""}${i.partialFilterExpression ? " [partial]" : ""}`).join(", ")}`);
  }

  line("4. TTL index on holds");
  const h = await c.holds.insertOne({ _id: new ObjectId(), slotId: new ObjectId(), userId: new ObjectId(), startTime: new Date(), endTime: addMinutes(new Date(), 60), expiresAt: new Date(Date.now() - 1000) });
  console.log(`Inserted an already-expired hold ${h.insertedId}. MongoDB's TTL monitor (runs every 60 s) will delete it automatically.`);
  console.log("Check with: db.holds.find() in mongosh after a minute.");

  line("5. Geospatial $near: lots nearest to Bahria University E-8");
  const near = await c.lots.aggregate([{ $geoNear: { near: { type: "Point", coordinates: [73.0355, 33.7155] }, distanceField: "m", spherical: true } }, { $project: { name: 1, m: { $round: ["$m", 0] } } }]).toArray();
  for (const l of near) console.log(`  ${l.name}: ${l.m} m`);

  await (await getMongoClient()).close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
