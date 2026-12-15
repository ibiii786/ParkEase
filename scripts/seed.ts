// npm run seed        -> fill an EMPTY database with demo data
// npm run seed:reset  -> DELETE everything in the database, then fill it with demo data
//
// Demo logins (all use the password in DEMO_PASSWORD below):
//   admin@parkease.test       admin
//   attendant@parkease.test   attendant (Blue Area lot)
//   attendant2@parkease.test  attendant (F-7 Markaz lot)
//   driver@parkease.test      driver
//   driver2@parkease.test     driver (a second account, to test two people booking)
import "./_env";
import { ObjectId } from "mongodb";
import { cols, getMongoClient } from "../src/lib/db";
import { ensureSchema } from "../src/lib/schema";
import { generateSlots } from "../src/lib/layout";
import { hashPassword } from "../src/lib/password";
import { newBookingCode, priceFor } from "../src/lib/reservations";
import { addMinutes, hhmmToMin, pkDate, pkParts } from "../src/lib/time";
import { ALLOWED_SLOTS, type ReservationStatus, type VehicleType } from "../src/lib/config";
import type { LotDoc, ReservationDoc, SlotDoc, UserDoc, VehicleDoc } from "../src/lib/types";

async function main() {
  const DEMO_PASSWORD = "Parkease@123";
  const HISTORY_DAYS = 30;
  const FUTURE_DAYS = 3;

  const reset = process.argv.includes("--reset");
  const c = await cols();

  const existing = await c.db.listCollections({}, { nameOnly: true }).toArray();
  const hasData = (await c.users.estimatedDocumentCount().catch(() => 0)) > 0;
  if (hasData && !reset) {
    console.error("The database already has data. Run `npm run seed:reset` to wipe it and reseed.");
    process.exit(1);
  }
  for (const col of existing) await c.db.collection(col.name).drop();
  await ensureSchema(c.db, (m) => console.log(m));

  // Deterministic pseudo-random numbers so every seed gives the same data.
  let s = 42;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

  // ---------------------------------------------------------------- lots + slots
  const now = new Date();
  const lotSpecs = [
    {
      name: "Blue Area Plaza Parking", address: "Jinnah Avenue, Blue Area", city: "Islamabad", coords: [73.0632, 33.7136] as [number, number],
      openingHours: { open: "07:00", close: "23:00", is24h: false }, amenities: ["CCTV", "Covered", "EV charging", "Security guard"],
      peak: { from: "09:00", to: "11:00", multiplier: 1.5 },
      floors: [{ code: "B1", name: "Basement 1", rows: 4, cols: 8, pricePerHour: 100 }, { code: "B2", name: "Basement 2", rows: 4, cols: 8, pricePerHour: 80 }],
    },
    {
      name: "F-7 Markaz Parking", address: "Jinnah Super Market, F-7 Markaz", city: "Islamabad", coords: [73.0551, 33.7206] as [number, number],
      openingHours: { open: "00:00", close: "24:00", is24h: true }, amenities: ["Open air", "24 hours", "CCTV"],
      peak: { from: "18:00", to: "21:00", multiplier: 1.25 },
      floors: [{ code: "G", name: "Ground", rows: 3, cols: 10, pricePerHour: 80 }],
    },
    {
      name: "E-8 Campus Parking", address: "Shangrilla Road, E-8", city: "Islamabad", coords: [73.0355, 33.7155] as [number, number],
      openingHours: { open: "07:00", close: "22:00", is24h: false }, amenities: ["Covered", "Bike bay", "EV charging"],
      peak: null,
      floors: [{ code: "L1", name: "Level 1", rows: 3, cols: 6, pricePerHour: 50 }, { code: "L2", name: "Level 2", rows: 3, cols: 6, pricePerHour: 40 }],
    },
  ];

  const lots: LotDoc[] = [];
  const slots: SlotDoc[] = [];
  for (const l of lotSpecs) {
    const lot: LotDoc = {
      _id: new ObjectId(), name: l.name, address: l.address, city: l.city,
      location: { type: "Point", coordinates: l.coords }, openingHours: l.openingHours,
      floors: l.floors.map((f) => ({ code: f.code, name: f.name })), amenities: l.amenities, peak: l.peak, isActive: true, createdAt: now,
    };
    lots.push(lot);
    for (const f of l.floors) slots.push(...generateSlots(lot._id, f));
  }
  await c.lots.insertMany(lots);
  await c.slots.insertMany(slots);
  console.log(`lots: ${lots.length}, slots: ${slots.length}`);

  // ---------------------------------------------------------------- users + vehicles
  const hash = await hashPassword(DEMO_PASSWORD);
  const mk = (name: string, email: string, role: UserDoc["role"], extra: Partial<UserDoc> = {}): UserDoc => ({
    _id: new ObjectId(), name, email, passwordHash: hash, role, phone: `03${Math.floor(100000000 + rnd() * 899999999)}`, assignedLotId: null, createdAt: addMinutes(now, -60 * 24 * 40), ...extra,
  });
  const admin = mk("Admin User", "admin@parkease.test", "admin");
  const att1 = mk("Asad Attendant", "attendant@parkease.test", "attendant", { assignedLotId: lots[0]._id });
  const att2 = mk("Bilal Attendant", "attendant2@parkease.test", "attendant", { assignedLotId: lots[1]._id });
  const demoDriver = mk("Demo Driver", "driver@parkease.test", "driver");
  const demoDriver2 = mk("Second Driver", "driver2@parkease.test", "driver");
  // Enough drivers that every booking can use a vehicle that isn't parked elsewhere at the same time.
  const first = ["Ayesha", "Hamza", "Fatima", "Usman", "Zainab", "Ali", "Sana", "Omar", "Hira", "Saad", "Maryam", "Daniyal", "Iqra", "Taha", "Bilal", "Areeba", "Fahad", "Mahnoor", "Hassan", "Noor"];
  const last = ["Khan", "Ali", "Noor", "Tariq", "Shah", "Raza", "Iqbal", "Farooq", "Javed", "Ahmed", "Aziz", "Butt", "Malik", "Qureshi"];
  const drivers = Array.from({ length: 160 }, (_, i) => {
    const n = `${first[i % first.length]} ${last[(i * 7) % last.length]}`;
    return mk(n, `${n.split(" ")[0].toLowerCase()}.${n.split(" ")[1].toLowerCase()}${i}@parkease.test`, "driver");
  });
  await c.users.insertMany([admin, att1, att2, demoDriver, demoDriver2, ...drivers]);

  const vehicles: VehicleDoc[] = [];
  const makes: Record<VehicleType, string[]> = { car: ["Toyota Corolla", "Honda Civic", "Suzuki Alto", "Honda City", "Kia Sportage"], ev: ["MG ZS EV", "BYD Atto 3", "Hyundai Ioniq"], bike: ["Honda CD 70", "Yamaha YBR", "Suzuki GS 150"] };
  const plate = (t: VehicleType) => `${pick(["LEA", "ICT", "RIM", "AFR", "LEB", "IDN"])}-${Math.floor(100 + rnd() * 9900)}${t === "bike" ? "B" : ""}`;
  const usedPlates = new Set<string>();
  const addVehicle = (u: UserDoc, type: VehicleType) => {
    let p = plate(type);
    while (usedPlates.has(p)) p = plate(type);
    usedPlates.add(p);
    vehicles.push({ _id: new ObjectId(), userId: u._id, plateNumber: p, type, make: pick(makes[type]), colour: pick(["White", "Black", "Silver", "Grey", "Red", "Blue"]), createdAt: u.createdAt });
  };
  addVehicle(demoDriver, "car");
  addVehicle(demoDriver, "bike");
  addVehicle(demoDriver2, "car");
  addVehicle(demoDriver2, "ev");
  drivers.forEach((d, i) => addVehicle(d, i % 4 === 1 ? "bike" : i % 8 === 0 ? "ev" : "car"));
  await c.vehicles.insertMany(vehicles);
  console.log(`users: ${drivers.length + 5}, vehicles: ${vehicles.length}`);

  // ---------------------------------------------------------------- reservations
  // The two demo drivers get no random bookings, so they can always book during a demo.
  const fleet = vehicles.filter((v) => !v.userId.equals(demoDriver._id) && !v.userId.equals(demoDriver2._id));
  const lotById = new Map(lots.map((l) => [l._id.toHexString(), l]));
  const reservations: ReservationDoc[] = [];
  const today = pkDate(pkParts(now).dateKey);
  // Per-vehicle busy ranges, so one car is never in two slots at once.
  const busy = new Map<string, [number, number][]>();
  const freeVehicle = (list: VehicleDoc[], s: Date, e: Date) => {
    for (let tries = 0; tries < 40; tries++) {
      const v = pick(list);
      const ranges = busy.get(v._id.toHexString()) ?? [];
      if (!ranges.some(([a, b]) => a < e.getTime() && b > s.getTime())) return v;
    }
    return null;
  };

  for (const slot of slots) {
    const lot = lotById.get(slot.lotId.toHexString())!;
    const okVehicles = fleet.filter((v) => ALLOWED_SLOTS[v.type].includes(slot.type));
    const open = lot.openingHours.is24h ? 6 * 60 : hhmmToMin(lot.openingHours.open);
    const close = lot.openingHours.is24h ? 24 * 60 : hhmmToMin(lot.openingHours.close);
    const busyness = slot.type === "car" ? 1 : slot.type === "bike" ? 0.6 : 0.45;

    for (let d = -HISTORY_DAYS; d <= FUTURE_DAYS; d++) {
      const day = addMinutes(today, d * 24 * 60);
      const weekend = [0, 6].includes(new Date(day.getTime() + 5 * 3600e3).getUTCDay());
      const fill = (d > 0 ? 0.35 : d === 0 ? 0.7 : 0.9) * busyness * (weekend ? 0.7 : 1);
      let t = open + Math.floor(rnd() * 8) * 15;
      while (t < close - 60) {
        const dur = (2 + Math.floor(rnd() * 14)) * 15; // 30 min .. 3h45
        const endMin = Math.min(close, t + dur);
        if (rnd() < fill && endMin - t >= 30) {
          const start = addMinutes(day, t);
          const end = addMinutes(day, endMin);
          const v = freeVehicle(okVehicles, start, end);
          if (!v) {
            t = endMin;
            continue;
          }
          let status: ReservationStatus;
          if (end <= now) {
            const r = rnd();
            status = r < 0.82 ? "completed" : r < 0.92 ? "cancelled" : "no_show";
          } else if (start <= now) status = rnd() < 0.85 ? "checked_in" : "confirmed";
          else status = rnd() < 0.9 ? "confirmed" : "cancelled";
          if (status === "confirmed" && start < addMinutes(now, -15)) status = "checked_in";

          const base = priceFor(slot, lot, start, end);
          const overstay = status === "completed" && rnd() < 0.08 ? Math.round(slot.pricePerHour * 0.375 * Math.ceil(rnd() * 3)) : 0;
          const created = addMinutes(start, -(30 + Math.floor(rnd() * 60 * 24 * 2)));
          const history: ReservationDoc["statusHistory"] = [{ status: "confirmed", at: created, byUserId: v.userId }];
          let checkInAt: Date | null = null;
          let checkOutAt: Date | null = null;
          if (status === "checked_in" || status === "completed") {
            checkInAt = addMinutes(start, Math.floor(rnd() * 10) - 5);
            history.push({ status: "checked_in", at: checkInAt, byUserId: att1._id });
          }
          if (status === "completed") {
            checkOutAt = addMinutes(end, overstay ? 20 : -Math.floor(rnd() * 15));
            history.push({ status: "completed", at: checkOutAt, byUserId: att1._id });
          }
          if (status === "cancelled") history.push({ status, at: addMinutes(created, 30), byUserId: v.userId });
          if (status === "no_show") history.push({ status, at: addMinutes(start, 15), byUserId: null });
          if (status !== "cancelled") {
            const key = v._id.toHexString();
            if (!busy.has(key)) busy.set(key, []);
            busy.get(key)!.push([start.getTime(), end.getTime()]);
          }

          reservations.push({
            _id: new ObjectId(), bookingCode: newBookingCode(), kind: "booking", userId: v.userId, vehicleId: v._id, plateNumber: v.plateNumber,
            lotId: lot._id, slotId: slot._id, slotCode: slot.code, startTime: start, endTime: end, status,
            price: { base, overstay, total: base + overstay }, checkInAt, checkOutAt, statusHistory: history, createdAt: created,
          });
        }
        t = endMin + Math.floor(rnd() * 12) * 15;
      }
    }
  }

  // The demo driver: some history plus one upcoming booking tomorrow 10:00-12:00 if that slot is free.
  const demoCar = vehicles.find((v) => v.userId.equals(demoDriver._id) && v.type === "car")!;
  const blueCarSlots = slots.filter((x) => x.lotId.equals(lots[0]._id) && x.type === "car");
  for (let i = 0; i < 6; i++) {
    const day = addMinutes(today, -(3 + i * 4) * 24 * 60);
    const slot = pick(blueCarSlots);
    const start = addMinutes(day, 14 * 60);
    const end = addMinutes(start, 120);
    const clash = reservations.some((r) => r.slotId.equals(slot._id) && r.startTime < end && r.endTime > start && r.status !== "cancelled");
    if (clash) continue;
    const base = priceFor(slot, lots[0], start, end);
    reservations.push({
      _id: new ObjectId(), bookingCode: newBookingCode(), kind: "booking", userId: demoDriver._id, vehicleId: demoCar._id, plateNumber: demoCar.plateNumber,
      lotId: lots[0]._id, slotId: slot._id, slotCode: slot.code, startTime: start, endTime: end, status: "completed",
      price: { base, overstay: 0, total: base }, checkInAt: start, checkOutAt: end,
      statusHistory: [{ status: "confirmed", at: addMinutes(start, -600), byUserId: demoDriver._id }, { status: "completed", at: end, byUserId: att1._id }],
      createdAt: addMinutes(start, -600),
    });
  }

  // Make sure booking codes are unique before insert.
  const codes = new Set<string>();
  for (const r of reservations) {
    while (codes.has(r.bookingCode)) r.bookingCode = newBookingCode();
    codes.add(r.bookingCode);
  }
  for (let i = 0; i < reservations.length; i += 1000) await c.reservations.insertMany(reservations.slice(i, i + 1000));
  console.log(`reservations: ${reservations.length}`);

  await c.notifications.insertOne({ _id: new ObjectId(), userId: demoDriver._id, type: "welcome", message: "Welcome to ParkEase! Pick a lot, choose a time and reserve your slot.", read: false, createdAt: now });
  await c.audit.insertOne({ _id: new ObjectId(), actorId: admin._id, action: "seed", entity: "database", entityId: null, details: { reservations: reservations.length }, at: now });

  console.log(`\nDone. Log in with any demo account (see the top of scripts/seed.ts).`);
  await (await getMongoClient()).close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
