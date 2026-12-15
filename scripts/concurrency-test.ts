// npm run test:concurrency
// Fires 20 booking requests for the SAME slot and the SAME time at once,
// each from a different user. The transaction + slot lock must let exactly one win.
import "./_env";
import { ObjectId } from "mongodb";
import { cols, getMongoClient } from "../src/lib/db";
import { createReservation } from "../src/lib/reservations";
import { addMinutes, pkDate, pkParts } from "../src/lib/time";
import type { SessionUser } from "../src/lib/auth";

const N = Number(process.argv[2]) || 20;

async function main() {
  const c = await cols();
  const slot = await c.slots.findOne({ type: "car", status: "active" }, { sort: { code: 1 } });
  if (!slot) throw new Error("No slots found. Run npm run seed first.");
  const lot = (await c.lots.findOne({ _id: slot.lotId }))!;

  // A window 2 days from now at 13:00-14:00 Pakistan time, within any lot's hours.
  const day = addMinutes(pkDate(pkParts(new Date()).dateKey), 2 * 24 * 60);
  const start = addMinutes(day, 13 * 60);
  const end = addMinutes(start, 60);
  // Clear anything already there so the test starts from a free slot.
  await c.reservations.deleteMany({ slotId: slot._id, startTime: { $lt: end }, endTime: { $gt: start } });

  const tag = `ctest-${Date.now()}`;
  const users: SessionUser[] = [];
  const vehicleIds: ObjectId[] = [];
  for (let i = 0; i < N; i++) {
    const _id = new ObjectId();
    await c.users.insertOne({ _id, name: `Test User ${i}`, email: `${tag}-${i}@test.local`, passwordHash: "x".repeat(60), role: "driver", assignedLotId: null, createdAt: new Date() });
    const vid = new ObjectId();
    await c.vehicles.insertOne({ _id: vid, userId: _id, plateNumber: `T${Date.now() % 100000}-${i}`.slice(0, 15), type: "car", createdAt: new Date() });
    users.push({ _id, id: _id.toHexString(), name: `Test User ${i}`, email: "", role: "driver", assignedLotId: null });
    vehicleIds.push(vid);
  }

  console.log(`Slot ${slot.code} at ${lot.name}, ${start.toISOString()} -> ${end.toISOString()}`);
  console.log(`Sending ${N} simultaneous booking requests...`);
  const t0 = Date.now();
  const results = await Promise.allSettled(
    users.map((u, i) => createReservation(u, { slotId: slot._id, vehicleId: vehicleIds[i], start, end })),
  );
  const ms = Date.now() - t0;

  const wins = results.filter((r) => r.status === "fulfilled");
  const losses = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  const reasons = new Map<string, number>();
  for (const l of losses) reasons.set(l.reason.message, (reasons.get(l.reason.message) ?? 0) + 1);

  const inDb = await c.reservations.countDocuments({ slotId: slot._id, status: { $in: ["confirmed", "checked_in"] }, startTime: { $lt: end }, endTime: { $gt: start } });

  console.log(`\nFinished in ${ms} ms`);
  console.log(`  succeeded: ${wins.length}`);
  console.log(`  rejected:  ${losses.length}`);
  for (const [msg, n] of reasons) console.log(`    ${n} x "${msg}"`);
  console.log(`  overlapping active reservations in the database: ${inDb}`);
  const pass = wins.length === 1 && inDb === 1;
  console.log(pass ? "\nPASS: exactly one booking won; no double booking." : "\nFAIL: double booking detected!");

  // Clean up the test users, vehicles and bookings.
  const ids = users.map((u) => u._id);
  await c.reservations.deleteMany({ userId: { $in: ids } });
  await c.notifications.deleteMany({ userId: { $in: ids } });
  await c.vehicles.deleteMany({ userId: { $in: ids } });
  await c.users.deleteMany({ _id: { $in: ids } });
  await (await getMongoClient()).close();
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
