// Remove everything added or changed AFTER the demo data was seeded, and keep the demo data.
//
//   npm run db:clean            -> preview only (changes nothing)
//   npm run db:clean -- --apply -> actually clean
//   ENV_FILE=.env.vercel ...    -> run against the live Atlas database
//
// How it tells them apart: every MongoDB _id embeds its creation time, and the seed script
// writes an audit entry with action "seed" as its very last step. Any document whose _id is
// newer than that entry was created by someone using the app.
import "./_env";
import { ObjectId, type Collection, type Document } from "mongodb";
import { cols, getMongoClient } from "../src/lib/db";
import { generateSlots } from "../src/lib/layout";
import type { UserDoc } from "../src/lib/types";
import { DEMO_LOTS } from "./demo-lots";

const apply = process.argv.includes("--apply");

async function main() {
  const c = await cols();
  const seed = await c.audit.findOne({ action: "seed" }, { sort: { _id: -1 } });
  if (!seed) throw new Error("No seed marker found in auditLogs. Run `npm run seed:reset` instead.");
  const cutoff = seed._id as ObjectId;
  const cutoffAt = cutoff.getTimestamp();
  const newer = { _id: { $gt: cutoff } };
  console.log(`${apply ? "CLEANING" : "PREVIEW (nothing will change)"}: database "${c.db.databaseName}"`);
  console.log(`Demo data was seeded at ${cutoffAt.toISOString()}. Anything created after that is treated as yours.\n`);

  // ---- 2. demo bookings that staff acted on after seeding -> undo exactly those actions
  // Staff actions are recorded in the audit log; read them before step 1's audit cleanup runs.
  const statusOf: Record<string, string> = { check_in: "checked_in", check_out: "completed", cancel_reservation: "cancelled", maintenance_block: "cancelled" };
  const events = await c.audit.find({ _id: { $gt: cutoff }, action: { $in: Object.keys(statusOf) } }).toArray();
  const undo = new Map<string, { actor: ObjectId | null; at: Date; action: string }[]>();
  for (const e of events) {
    let ids: ObjectId[] = [];
    if (e.action === "maintenance_block") {
      const codes = ((e.details?.cancelled as string[]) ?? []);
      if (codes.length) ids = (await c.reservations.find({ bookingCode: { $in: codes } }, { projection: { _id: 1 } }).toArray()).map((r) => r._id);
    } else if (e.entityId) ids = [e.entityId];
    for (const id of ids) {
      if (id.getTimestamp() > cutoffAt || id.toHexString() > cutoff.toHexString()) continue; // a new booking: deleted in step 1
      const k = id.toHexString();
      undo.set(k, [...(undo.get(k) ?? []), { actor: e.actorId, at: e.at, action: e.action }]);
    }
  }
  console.log(`\nDemo bookings changed by staff since seeding: ${undo.size}`);
  for (const [id, acts] of undo) {
    const r = await c.reservations.findOne({ _id: new ObjectId(id) });
    if (!r) continue;
    const isUndone = (h: (typeof r.statusHistory)[number]) =>
      acts.some((a) => h.status === statusOf[a.action] && String(h.byUserId) === String(a.actor) && Math.abs(h.at.getTime() - a.at.getTime()) < 10_000);
    const history = r.statusHistory.filter((h) => !isUndone(h));
    const update: Document = { statusHistory: history, status: history[history.length - 1]?.status ?? "confirmed" };
    if (acts.some((a) => a.action === "check_in")) update.checkInAt = null;
    if (acts.some((a) => a.action === "check_out")) {
      update.checkOutAt = null;
      update.price = { ...r.price, overstay: 0, total: r.price.base };
    }
    console.log(`    ${r.bookingCode}  ${r.slotCode}  ${r.status} -> ${update.status}`);
    if (apply) await c.reservations.updateOne({ _id: r._id }, { $set: update });
  }

  // ---- 3. put the demo lots, slots and users back to their seeded settings
  // Seeded lots were inserted in DEMO_LOTS order, so sorting by _id lines them up.
  const lots = await c.lots.find({ _id: { $lte: cutoff } }).sort({ _id: 1 }).toArray();
  let lotsFixed = 0;
  let slotsFixed = 0;
  for (const [i, lot] of lots.entries()) {
    const spec = DEMO_LOTS[i];
    if (!spec) break;
    const want = {
      name: spec.name, address: spec.address, city: spec.city, location: { type: "Point" as const, coordinates: spec.coords },
      openingHours: spec.openingHours, floors: spec.floors.map((f) => ({ code: f.code, name: f.name })), amenities: spec.amenities, peak: spec.peak, isActive: true,
    };
    const differs = Object.entries(want).some(([k, v]) => JSON.stringify((lot as Document)[k]) !== JSON.stringify(v));
    if (differs) {
      lotsFixed++;
      console.log(`    lot "${lot.name}" -> restored to "${spec.name}" defaults`);
      if (apply) await c.lots.updateOne({ _id: lot._id }, { $set: want });
    }
    for (const f of spec.floors) {
      for (const g of generateSlots(lot._id, f)) {
        const cur = await c.slots.findOne({ lotId: lot._id, floor: f.code, "position.row": g.position.row, "position.col": g.position.col, _id: { $lte: cutoff } });
        if (!cur) continue;
        if (cur.code !== g.code || cur.type !== g.type || cur.pricePerHour !== g.pricePerHour || cur.status !== "active") {
          slotsFixed++;
          if (apply) await c.slots.updateOne({ _id: cur._id }, { $set: { code: g.code, type: g.type, pricePerHour: g.pricePerHour, status: "active" } });
        }
      }
    }
  }
  console.log(`\nDemo lots with changed settings: ${lotsFixed}   demo slots changed (type, price or out of service): ${slotsFixed}`);

  const blue = lots[0]?._id ?? null;
  const f7 = lots[1]?._id ?? null;
  const expected = (email: string): { role: UserDoc["role"]; assignedLotId: ObjectId | null } =>
    email === "admin@parkease.test" ? { role: "admin", assignedLotId: null }
    : email === "attendant@parkease.test" ? { role: "attendant", assignedLotId: blue }
    : email === "attendant2@parkease.test" ? { role: "attendant", assignedLotId: f7 }
    : { role: "driver", assignedLotId: null };
  const users = await c.users.find({ _id: { $lte: cutoff } }, { projection: { email: 1, role: 1, assignedLotId: 1 } }).toArray();
  const changedUsers = users.filter((u) => {
    const e = expected(u.email);
    return u.role !== e.role || String(u.assignedLotId ?? null) !== String(e.assignedLotId);
  });
  console.log(`Demo users whose role or lot was changed: ${changedUsers.length}`);
  for (const u of changedUsers) {
    console.log(`    ${u.email}: ${u.role} -> ${expected(u.email).role}`);
    if (apply) await c.users.updateOne({ _id: u._id }, { $set: expected(u.email) });
  }

  // ---- 1. documents created after the seed
  const targets: [string, Collection<Document>][] = [
    ["reservations (bookings + maintenance blocks)", c.reservations as unknown as Collection<Document>],
    ["parking lots", c.lots as unknown as Collection<Document>],
    ["slots", c.slots as unknown as Collection<Document>],
    ["vehicles", c.vehicles as unknown as Collection<Document>],
    ["users (registered accounts)", c.users as unknown as Collection<Document>],
    ["holds", c.holds as unknown as Collection<Document>],
    ["notifications", c.notifications as unknown as Collection<Document>],
    ["audit log entries", c.audit as unknown as Collection<Document>],
  ];
  console.log("\nAdded after seeding (deleted):");
  for (const [label, col] of targets) {
    const n = await col.countDocuments(newer);
    console.log(`  ${String(n).padStart(5)}  ${label}`);
    if (apply && n) await col.deleteMany(newer);
  }

  // ---- 4. what remains of the demo data
  const remain = {
    lots: await c.lots.countDocuments(),
    slots: await c.slots.countDocuments(),
    users: await c.users.countDocuments(),
    vehicles: await c.vehicles.countDocuments(),
    reservations: await c.reservations.countDocuments(),
  };
  console.log(`\nNow in the database: ${JSON.stringify(remain)}`);
  console.log(apply ? "\nDone." : "\nPreview only. Run again with --apply to clean.");
  await (await getMongoClient()).close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
