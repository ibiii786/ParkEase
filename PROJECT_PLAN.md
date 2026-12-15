# ParkEase: Parking Slot Reservation System
**Advanced Databases Project · BSCS-7 Section B**
Huzaifa Abbas (01-134232-076) · Ghulam Ibrahim (01-134232-055)

> Assigned brief: *Display parking slots and manage time-based reservations without overlaps.*
> Course rules: open-ended scope, **MongoDB** backend, own frontend, **submit a live website link** (no localhost or screenshots).

"ParkEase" is a placeholder name. Rename it if you like.

---

## 1. Problem, objectives, outcomes

**Problem.** Drivers waste time looking for parking, and lots double-book or under-use their space because nothing tracks who has which slot and when.

**Objectives**
1. Show every slot in a lot on a visual map, with live availability for any time window.
2. Let drivers reserve a slot for a time range, and **guarantee that two reservations on the same slot never overlap**, even when two people click "Book" at the same moment.
3. Give staff tools to check vehicles in and out and to block slots for maintenance.
4. Give admins analytics (occupancy, revenue, peak hours) computed with MongoDB aggregation.

**Expected outcomes**
- A live, permanently hosted website.
- A MongoDB design that demonstrates the course's concepts: schema validation, indexing, aggregation, transactions and concurrency control, TTL, geospatial queries, and query plans.

---

## 2. User roles

| Role | What they can do |
|---|---|
| **Guest** (not logged in) | Browse lots, view the slot map and availability, then sign up to book |
| **Driver** | Manage profile and vehicles; search, book, extend and cancel reservations; booking pass with QR code; waitlist; reviews |
| **Attendant** (lot staff) | Today's board for their lot; check in and check out by plate, booking code or QR; mark no-shows; walk-in bookings |
| **Admin** | Manage lots, floors, slots and pricing; manage users and roles; maintenance blocks; view and cancel any reservation; analytics; audit log |

---

## 3. Features

### 3.1 Core (must build: this is the brief)
1. **Authentication**: register and login, bcrypt-hashed passwords, JWT in an httpOnly cookie, role-based route protection.
2. **Lots, floors and slots (admin)**: create a lot (name, address, map location, opening hours), its floors, and its slots. Each slot has a code (`B1-A07`), a type (car, bike, EV charging, disabled, VIP), a price per hour, and a status (active or under maintenance).
3. **Visual slot map**: a floor-by-floor grid. Each slot is coloured for the chosen time window: 🟢 free, 🔴 reserved, 🟡 occupied now, ⚫ maintenance, 🔵 yours.
4. **Availability search**: pick lot, date, start and end time, and vehicle type, and see only the slots that are free for the *whole* window.
5. **Reservation without overlaps**: the central feature. See §5 for how the database enforces it.
6. **Booking rules**, enforced on the server:
   - 15-minute granularity, minimum 30 minutes, maximum 12 hours.
   - No bookings in the past; no more than 7 days ahead.
   - The booking must fall within the lot's opening hours.
   - The slot type must match the vehicle type (a bike can't take a car slot).
   - A driver can hold at most 3 upcoming reservations.
7. **My reservations**: upcoming, active and past tabs; **cancel** (free until 1 hour before the start); **extend** (re-checked for overlaps).
8. **Vehicles**: a driver saves vehicles (plate number, type, colour) and picks one when booking.
9. **Price calculation**: hours × slot rate, shown before confirming and stored on the reservation.
10. **Admin reservation management**: a searchable, filterable table of all reservations; cancel with a reason.

### 3.2 Strongly recommended (makes it a complete system)
11. **Reservation lifecycle**: `confirmed → checked_in → completed`, plus `cancelled` and `no_show`. Each change is recorded in an embedded `statusHistory` array.
12. **Attendant check-in and check-out**: search by plate or booking code, or scan the QR code. Leaving late adds an overstay charge.
13. **Automatic no-show**: if a driver hasn't checked in 15 minutes after the start, the booking becomes `no_show` and the slot is freed.
14. **Temporary hold**: selecting a slot holds it for 5 minutes while the driver confirms. Holds live in a collection with a **TTL index**, so MongoDB deletes expired holds by itself.
15. **Maintenance blocks**: an admin blocks a slot for a time range. Blocks take part in the same overlap check, so nobody can book over them.
16. **Analytics dashboard** (aggregation pipelines; see §6):
    - Occupancy rate per lot and per floor
    - Hour-of-day × weekday heatmap (peak hours)
    - Revenue per day, week and month
    - Most and least used slots
    - Cancellation and no-show rates
    - Bookings by vehicle type
17. **Slot timeline**: a Gantt-style bar for each slot showing that day's bookings.
18. **In-app notifications**: booking confirmed, starts in 30 minutes, cancelled by admin, waitlist slot available.
19. **Audit log**: who did what and when (admin and attendant actions).

### 3.3 Creative extras (pick what time allows; they earn originality marks)
20. **Smart alternatives**: if the chosen slot is taken, suggest (a) the nearest free slot on the same floor for the same time, or (b) the next free time for the same slot.
21. **Nearby lots on a map**: Leaflet with OpenStreetMap (free) and a MongoDB **`$near` geospatial query** on a `2dsphere` index. Results are sorted by distance from the user.
22. **Recurring bookings**: for example "every weekday 9:00–17:00 for 4 weeks". All occurrences are checked and inserted in **one transaction**, so either every one is booked or none is.
23. **Waitlist**: join a queue for a slot and time; when a booking is cancelled, the first person waiting is notified.
24. **Dynamic pricing**: a peak-hour multiplier (for example 1.5× from 9–11 am) and weekend rates, defined by admin pricing rules.
25. **QR booking pass**: a printable or phone-friendly pass with a QR code the attendant scans.
26. **Simulated wallet**: top up demo credit, pay from it, and get automatic refunds on cancellation. Payment and wallet update happen in one transaction. *(Use no real payment gateway.)*
27. **Reviews and ratings** for lots, with the average rating kept on the lot document.
28. **Search with autocomplete** for lot names and areas: Atlas Search or a text index.
29. **CSV and PDF export** of reports for admins.
30. **Responsive and installable**: mobile-first UI, dark mode, PWA.

> Suggested scope: build **1–19** fully, then add **20, 21, 22, 25** as the creative highlights. Add the rest only if time remains.

---

## 4. Database design (MongoDB)

### 4.1 Collections

```text
users          { _id, name, email (unique), passwordHash, phone, role: "driver"|"attendant"|"admin",
                 assignedLotId?, walletBalance, createdAt }

vehicles       { _id, userId → users, plateNumber (unique), type: "car"|"bike"|"ev", make, colour }

parkingLots    { _id, name, address, city,
                 location: { type: "Point", coordinates: [lng, lat] },     ← 2dsphere
                 openingHours: { open: "07:00", close: "23:00" },
                 floors: [ { code: "B1", name: "Basement 1" }, ... ],      ← embedded (small, fixed)
                 amenities: ["cctv","covered","ev"], avgRating, ratingCount, isActive }

slots          { _id, lotId → parkingLots, floor: "B1", code: "B1-A07",
                 type: "car"|"bike"|"ev"|"disabled"|"vip",
                 pricePerHour, status: "active"|"maintenance",
                 position: { row, col } }                                  ← for drawing the grid

reservations   { _id, bookingCode (unique, e.g. "PK-7F3K2"),
                 userId, vehicleId, lotId, slotId,
                 kind: "booking"|"maintenance",
                 startTime, endTime,                                       ← stored in UTC
                 status: "confirmed"|"checked_in"|"completed"|"cancelled"|"no_show",
                 price: { base, multiplier, total }, paymentStatus,
                 checkInAt?, checkOutAt?, recurringGroupId?,
                 statusHistory: [ { status, at, byUserId, note } ],        ← embedded
                 createdAt }

holds          { _id, slotId, userId, startTime, endTime, expiresAt }      ← TTL index on expiresAt

waitlist       { _id, slotId, userId, startTime, endTime, createdAt, notified }
notifications  { _id, userId, type, message, read, createdAt }             ← TTL: delete after 30 days
pricingRules   { _id, lotId, days: [1..7], from: "09:00", to: "11:00", multiplier }
reviews        { _id, lotId, userId, rating 1–5, comment, createdAt }
auditLogs      { _id, actorId, action, entity, entityId, before, after, at }
```

**Embedding or referencing: the reasons to give in the viva**
- `floors` are *embedded* in a lot: few of them, always read with the lot, rarely changed.
- `slots` are a *separate collection*: there can be hundreds, they are queried on their own, and reservations reference them.
- `statusHistory` is *embedded* in a reservation: bounded in size and always read with it.
- `reservations` are a *separate collection* and reference slots and users: they grow without limit, which is the classic case for referencing.

### 4.2 Schema validation (`$jsonSchema` on the collection)
- `reservations`: required fields, `status` enum, `startTime` and `endTime` must be dates.
- `endTime > startTime` is checked with `$expr` inside the validator: `{ $expr: { $gt: ["$endTime", "$startTime"] } }`.
- `slots.type` and `users.role` are enums; `pricePerHour` must be at least 0.

### 4.3 Indexes

| Collection | Index | Why |
|---|---|---|
| reservations | `{ slotId: 1, startTime: 1, endTime: 1 }`, **partial**: `status ∈ {confirmed, checked_in}` | Makes the overlap check an index scan |
| reservations | `{ lotId: 1, startTime: 1 }` | Lot-wide availability for a window |
| reservations | `{ userId: 1, startTime: -1 }` | "My reservations" |
| reservations | `{ bookingCode: 1 }` **unique** | Check-in lookup |
| users | `{ email: 1 }` **unique** | Login |
| vehicles | `{ plateNumber: 1 }` **unique** | Attendant search |
| slots | `{ lotId: 1, code: 1 }` **unique** | No duplicate slot codes |
| parkingLots | `{ location: "2dsphere" }` | Nearby lots |
| parkingLots | text index on `name, address, city` | Search |
| holds | `{ expiresAt: 1 }`, `expireAfterSeconds: 0` | **TTL**: holds disappear automatically |
| notifications | `{ createdAt: 1 }`, `expireAfterSeconds: 2592000` | TTL: 30 days |

Run `.explain("executionStats")` on the overlap query before and after adding the index, and put both outputs in the report: `COLLSCAN` before, `IXSCAN` after, with documents examined.

---

## 5. Preventing overlaps (the heart of the project)

### 5.1 The overlap rule
Two time ranges `[aStart, aEnd)` and `[bStart, bEnd)` overlap **if and only if** `aStart < bEnd AND aEnd > bStart`.
Ranges that only touch (one ends at 10:00 and the next starts at 10:00) do **not** overlap.

```js
// Does anything already block this slot in [newStart, newEnd)?
db.reservations.findOne({
  slotId,
  status: { $in: ["confirmed", "checked_in"] },
  startTime: { $lt: newEnd },
  endTime:   { $gt: newStart }
})
```

### 5.2 The race condition
If two drivers press "Book" at the same moment, both checks can find nothing and both inserts succeed, which is a double booking. A simple check-then-insert is **not safe**.

### 5.3 The fix: a multi-document transaction plus a write on the slot
Inside a transaction, first **write to the slot document** (increment a `version` counter). Two concurrent transactions that write the same document produce a **WriteConflict**. MongoDB aborts one of them, the driver retries it, and on the retry the overlap check sees the first booking and rejects the second.

```js
await session.withTransaction(async () => {
  // 1. Take a "lock" on the slot: concurrent bookings of this slot now conflict
  await slots.updateOne({ _id: slotId, status: "active" },
                        { $inc: { version: 1 } }, { session });

  // 2. Check for overlaps (bookings and maintenance blocks)
  const clash = await reservations.findOne({
    slotId, status: { $in: ["confirmed","checked_in"] },
    startTime: { $lt: end }, endTime: { $gt: start }
  }, { session });
  if (clash) throw new Error("SLOT_TAKEN");

  // 3. Insert the reservation
  await reservations.insertOne({ ...doc }, { session });
}, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
```

**Prove it works (put this in the report):** write a small script that sends 20 simultaneous booking requests for the same slot and time. Exactly **1 succeeds** and 19 get "slot taken". Show the result.

*Alternative to mention:* split time into 15-minute blocks and insert one document per block into a collection with a **unique index** on `{slotId, blockStart}`. A duplicate-key error means the slot is taken. This is simpler, but it creates more documents. Explain why you chose the transaction approach.

### 5.4 Free slots for a time window
```js
const busy = await reservations.distinct("slotId", {
  lotId, status: { $in: ["confirmed","checked_in"] },
  startTime: { $lt: end }, endTime: { $gt: start }
});
const free = await slots.find({ lotId, status: "active", type, _id: { $nin: busy } }).toArray();
```

---

## 6. Aggregation pipelines (analytics)

| Report | Main stages |
|---|---|
| Revenue per day | `$match` (completed) → `$group` by `$dateTrunc` (day, timezone `Asia/Karachi`) → `$sum: "$price.total"` → `$sort` |
| Peak-hour heatmap | `$project` `$hour` and `$dayOfWeek` → `$group` → counts for a 7×24 grid |
| Occupancy % per lot | `$lookup` slots → hours booked ÷ (slots × opening hours) |
| Top slots | `$group` by slotId → `$sortByCount` → `$lookup` slot code |
| Status breakdown | `$group` by status → cancellation and no-show rates |
| Dashboard KPIs in one query | `$facet` { today, revenue, byType, byStatus } |
| Booking length distribution | `$bucket` on duration (0–1 h, 1–3 h, 3–6 h, 6 h+) |
| Driver's history summary | `$match` userId → `$group` total hours and total spent |

---

## 7. Pages (frontend)

**Public:** Home page · Lots list with map and search · Lot detail with floor tabs, slot grid and time picker · Login and register

**Driver:** Booking checkout (summary and price) · Booking pass (QR code) · My reservations (upcoming, active, history) · My vehicles · Notifications · Profile and wallet

**Attendant:** Today's board (arrivals, currently parked, overdue) · Check-in and check-out (search or QR scan) · Walk-in booking

**Admin:** Analytics dashboard · Lots (create and edit) · Slot layout editor (grid) · Reservations table · Maintenance blocks · Pricing rules · Users and roles · Audit log

---

## 8. API (Next.js route handlers)

```text
POST   /api/auth/register | /api/auth/login | /api/auth/logout      GET /api/auth/me
GET    /api/lots?near=lng,lat&q=        GET /api/lots/:id
GET    /api/lots/:id/availability?floor=&start=&end=&type=
GET    /api/slots/:id/timeline?date=
POST   /api/holds                      DELETE /api/holds/:id
POST   /api/reservations               GET /api/reservations/me
PATCH  /api/reservations/:id/cancel  | /extend
POST   /api/reservations/recurring
POST   /api/reservations/:id/check-in | /check-out     (attendant)
GET/POST/DELETE /api/vehicles
POST   /api/waitlist
GET    /api/notifications              PATCH /api/notifications/:id/read
— admin —
CRUD   /api/admin/lots  /api/admin/slots  /api/admin/pricing-rules  /api/admin/users
POST   /api/admin/maintenance
GET    /api/admin/reservations?status=&lot=&from=&to=
GET    /api/admin/analytics/{overview|revenue|heatmap|occupancy|top-slots}
GET    /api/admin/audit-logs
POST   /api/cron/no-shows              (protected by a secret; called by the scheduler)
```

---

## 9. Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Frontend and backend API in one project, so there is one deploy |
| Database | **MongoDB Atlas** with the official `mongodb` Node driver | The native driver gives full control over transactions, aggregation and validators, which is what the course grades. (Mongoose is fine if you prefer it.) |
| Validation | Zod (API inputs) + `$jsonSchema` (database) | Validation at both layers |
| Auth | bcrypt + JWT (`jose`) in an httpOnly cookie | Simple, and uses your own `users` collection |
| UI | Tailwind CSS + shadcn/ui | Looks polished quickly |
| Charts | Recharts | Analytics dashboard |
| Map | Leaflet + OpenStreetMap | Free, no API key |
| QR | `qrcode` (generate) and `html5-qrcode` (scan) | Booking pass and check-in |
| Dates | date-fns / date-fns-tz | Store UTC, show `Asia/Karachi` |

---

## 10. Hosting that lasts all semester (free)

| Piece | Service | Free tier |
|---|---|---|
| Database | **MongoDB Atlas M0** | Free with no expiry, 512 MB, a real 3-node replica set (so **transactions work**), TTL, geospatial, aggregation, Atlas Search |
| Website and API | **Vercel Hobby** | Free with no expiry, **doesn't sleep** (unlike Render's free tier, which takes ~50 s to wake), HTTPS, auto-deploy on every `git push` |
| Code | **GitHub** (private or public repo) | Both partners push; Vercel builds from it |
| Scheduled jobs | **GitHub Actions** cron (every 15 min) calling `/api/cron/no-shows` | Free. Vercel Hobby crons run only once a day. It also keeps the database in regular use, so Atlas doesn't pause it for being idle |
| Email (optional) | Resend | Free tier |

**Final link:** `https://parkease-<something>.vercel.app`. A custom domain is optional.

### Setup steps
1. **Atlas**: create a free M0 cluster (nearest region, e.g. AWS Mumbai) → create a database user → *Network Access* → allow `0.0.0.0/0` (Vercel has no fixed IPs) → copy the connection string.
2. **GitHub**: create a repo and add both partners as collaborators.
3. **Vercel**: *Import* the repo → add environment variables `MONGODB_URI`, `JWT_SECRET`, `CRON_SECRET` → Deploy.
4. In code, **cache the MongoClient** in a global variable so serverless functions reuse one connection.
5. Run a **seed script** that creates collections with validators, indexes, 2–3 demo lots (each with 2 floors and about 40 slots), demo users for each role, and a few weeks of past bookings so the analytics have data.
6. Add a GitHub Actions workflow for the cron job.

---

## 11. Work split

| Huzaifa | Ghulam |
|---|---|
| DB design, validators, indexes, seed script | Next.js setup, UI kit, layout, auth pages |
| Reservation transaction, overlap logic, concurrency test | Slot map grid, time picker, booking flow UI |
| Holds (TTL), no-show cron, waitlist, recurring bookings | My reservations, vehicles, booking pass and QR |
| Analytics aggregation pipelines + explain() evidence | Admin dashboard charts, lots and slots editor |
| Attendant check-in and check-out API | Attendant screens, map of nearby lots |

Both: write the report, test, deploy, prepare the demo.

---

## 12. Milestones

| Week | Goal |
|---|---|
| 1 | Repo, Atlas, Vercel deploy of a "hello" page (**the live link works from day one**); schema, validators, indexes, seed |
| 2 | Auth and roles; lots, slots and vehicles CRUD; slot map with availability |
| 3 | Reservation transaction, rules, cancel and extend; My reservations; concurrency test passes |
| 4 | Lifecycle, check-in and check-out, holds (TTL), no-show cron, maintenance blocks |
| 5 | Analytics dashboard (aggregations), notifications, audit log |
| 6 | Creative extras (alternatives, map, recurring, QR) |
| 7 | Polish, mobile, bug fixes, report with explain() and concurrency evidence, demo rehearsal |

---

## 13. Report and demo checklist (what to show the examiner)
- [ ] Live URL plus demo logins for Driver, Attendant and Admin
- [ ] Collection diagram with the reasons for embedding or referencing
- [ ] `$jsonSchema` validators: show an invalid insert being rejected
- [ ] Index list, and `explain()` output before and after the index
- [ ] Overlap query, the transaction code, and the **20-concurrent-request test showing exactly one success**
- [ ] A TTL demo: a hold disappearing after 5 minutes
- [ ] Aggregation pipelines with their charts
- [ ] Geospatial `$near` query
- [ ] Atlas replica set, and why transactions need one
