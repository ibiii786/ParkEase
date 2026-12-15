# ParkEase: Parking Slot Reservation

**Live site: https://parkease-bahria.vercel.app**

Advanced Databases project (BSCS-7B): Huzaifa Abbas (01-134232-076) and Ghulam Ibrahim (01-134232-055).

ParkEase shows parking slots on a live map and takes time-based reservations. **Two active reservations on one slot can never overlap**, even when many people book at the same moment.

Built with **Next.js 16 (App Router, TypeScript)**, **MongoDB Atlas** (official Node driver), Tailwind CSS and Recharts. It is hosted on **Vercel**. The full scope and design are in [PROJECT_PLAN.md](PROJECT_PLAN.md).

---

## Run it locally

```bash
npm install
cp .env.example .env.local      # then fill in MONGODB_URI and JWT_SECRET
npm run seed                    # creates collections, validators, indexes and demo data
npm run dev                     # http://localhost:3000
```

No Atlas yet? Start a local replica set in a second terminal with `npm run dev:db`, then use `MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0`. Its data is kept in memory, so run `npm run seed` again after each restart.

### Demo accounts (created by the seed)

All of them use the password `Parkease@123`.

| Role | Email |
|---|---|
| Admin | admin@parkease.test |
| Attendant (Blue Area) | attendant@parkease.test |
| Attendant (F-7 Markaz) | attendant2@parkease.test |
| Driver | driver@parkease.test |
| Second driver | driver2@parkease.test |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run dev:db` | Start a local in-memory MongoDB replica set on port 27017 |
| `npm run db:setup` | Create or update collections, validators and indexes. Never deletes data |
| `npm run seed` | Fill an **empty** database with demo data |
| `npm run seed:reset` | **Delete everything**, then reseed |
| `npm run db:clean` | Preview removing only what was added after seeding (bookings, lots, accounts, staff actions); add `-- --apply` to do it. Admins can do the same in the app under **Admin → Test data** |
| `npm run test:concurrency` | Fire 20 simultaneous bookings at one slot and check that exactly one succeeds |
| `npm run db:demo` | Print evidence for the report: validator rejections, `explain()` plans, indexes, TTL, `$geoNear` |
| `npm run typecheck` / `npm run lint` | Static checks |

---

## Deploy for the whole semester (free)

1. **MongoDB Atlas**
   - Create a free **M0** cluster.
   - Under *Database Access*, add a user. Give it the **Atlas admin** role, so the setup script can update validators.
   - Under *Network Access*, allow `0.0.0.0/0`. Vercel has no fixed IP addresses.
   - Copy the connection string.
2. Point your local `.env.local` at Atlas and run `npm run seed` once.
3. **GitHub**: push this folder to a repository and add your partner as a collaborator.
4. **Vercel**
   - *Add New → Project*, then import the repository.
   - Add the environment variables `MONGODB_URI`, `MONGODB_DB`, `JWT_SECRET` and `CRON_SECRET`.
   - Deploy. Every `git push` to `main` redeploys.
5. **Scheduled job**: in the GitHub repository, open *Settings → Secrets → Actions* and add `APP_URL` (your Vercel URL) and `CRON_SECRET`. [.github/workflows/cron.yml](.github/workflows/cron.yml) then calls `/api/cron/sweep` every 15 minutes. The sweep releases no-shows and keeps the free cluster in regular use.

---

## How double bookings are prevented

Two time ranges overlap when `existing.start < new.end AND existing.end > new.start`. Ranges that only touch, such as 10:00–11:00 and 11:00–12:00, do not overlap.

A plain "check, then insert" is not safe: two requests can both check, both find nothing, and both insert. [src/lib/reservations.ts](src/lib/reservations.ts) therefore does all three steps inside **one multi-document transaction**:

1. **Lock the slot.** `$inc` the slot's `version` field. Two transactions writing the same document cannot both commit. MongoDB aborts the later one with a *WriteConflict*, and `withTransaction()` retries it.
2. **Check for overlaps.** Run the overlap query against the transaction's snapshot. It is served by a partial compound index on `{slotId, startTime, endTime}`.
3. **Insert** the reservation.

On the retry, the loser's snapshot already contains the winner's booking, so its overlap check fails. `npm run test:concurrency` shows this: 20 simultaneous requests produce 1 success and 19 rejections.

Maintenance blocks and booking extensions go through the same transaction, so they can never overlap a booking either.

## Database features used

| Feature | Where |
|---|---|
| `$jsonSchema` and `$expr` validators | [src/lib/schema.ts](src/lib/schema.ts). For example, `endTime` must be after `startTime` |
| Unique, compound, partial, text, `2dsphere` and TTL indexes | [src/lib/schema.ts](src/lib/schema.ts) |
| Multi-document ACID transactions | [src/lib/reservations.ts](src/lib/reservations.ts) |
| TTL collection: 5-minute slot holds, and notifications deleted after 30 days | `holds`, `notifications` |
| Aggregation: `$facet`, `$group`, `$dateTrunc`, `$bucket`, `$lookup`, `$dateDiff` | [src/lib/analytics.ts](src/lib/analytics.ts) (admin dashboard) |
| Geospatial `$geoNear` ("Nearest to me") | [src/lib/lots.ts](src/lib/lots.ts) |
| Full-text `$text` search | [src/lib/lots.ts](src/lib/lots.ts) |
| Embedding (`floors`, `statusHistory`) vs. referencing (`slots`, `reservations`) | See PROJECT_PLAN.md §4 |
