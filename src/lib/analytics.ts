import type { Document, ObjectId } from "mongodb";
import { TIMEZONE } from "./config";
import { cols } from "./db";
import { hhmmToMin } from "./time";

const TZ = TIMEZONE;

/**
 * All dashboard numbers in two aggregation round-trips:
 *  1. one $facet pipeline over reservations (KPIs, status mix, revenue per day,
 *     peak-hour heatmap, duration buckets, top slots, vehicle types via $lookup)
 *  2. one occupancy pipeline ($group + $lookup into lots and slots)
 */
export async function dashboard(opts: { lotId?: ObjectId | null; days: number }) {
  const { reservations } = await cols();
  const from = new Date(Date.now() - opts.days * 24 * 3600 * 1000);
  const match: Document = { kind: "booking", startTime: { $gte: from, $lte: new Date() } };
  if (opts.lotId) match.lotId = opts.lotId;

  const used = { status: { $in: ["completed", "checked_in", "confirmed"] } };
  const durationMin = { $dateDiff: { startDate: "$startTime", endDate: "$endTime", unit: "minute" } };

  const [facets] = await reservations
    .aggregate([
      { $match: match },
      {
        $facet: {
          kpis: [
            {
              $group: {
                _id: null,
                bookings: { $sum: 1 },
                revenue: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$price.total", 0] } },
                avgDurationMin: { $avg: durationMin },
                cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
                noShows: { $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] } },
              },
            },
          ],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
          revenueByDay: [
            { $match: { status: "completed" } },
            {
              $group: {
                _id: { $dateTrunc: { date: "$startTime", unit: "day", timezone: TZ } },
                revenue: { $sum: "$price.total" },
                bookings: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
          heatmap: [
            { $match: used },
            {
              $group: {
                _id: { dow: { $dayOfWeek: { date: "$startTime", timezone: TZ } }, hour: { $hour: { date: "$startTime", timezone: TZ } } },
                count: { $sum: 1 },
              },
            },
          ],
          durations: [
            { $match: used },
            {
              $bucket: {
                groupBy: durationMin,
                boundaries: [0, 60, 120, 240, 480, 721],
                default: "other",
                output: { count: { $sum: 1 } },
              },
            },
          ],
          topSlots: [
            { $match: used },
            { $group: { _id: "$slotId", code: { $first: "$slotCode" }, bookings: { $sum: 1 }, minutes: { $sum: durationMin } } },
            { $sort: { bookings: -1 } },
            { $limit: 8 },
          ],
          byVehicleType: [
            { $match: used },
            { $lookup: { from: "vehicles", localField: "vehicleId", foreignField: "_id", as: "v", pipeline: [{ $project: { type: 1 } }] } },
            { $group: { _id: { $ifNull: [{ $first: "$v.type" }, "unknown"] }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
          ],
        },
      },
    ])
    .toArray();

  const occ = await reservations
    .aggregate([
      { $match: { ...match, ...used } },
      { $group: { _id: "$lotId", bookedMin: { $sum: durationMin }, bookings: { $sum: 1 } } },
      { $lookup: { from: "parkingLots", localField: "_id", foreignField: "_id", as: "lot", pipeline: [{ $project: { name: 1, openingHours: 1 } }] } },
      { $lookup: { from: "slots", localField: "_id", foreignField: "lotId", as: "slotCount", pipeline: [{ $count: "n" }] } },
      { $project: { bookedMin: 1, bookings: 1, lot: { $first: "$lot" }, slots: { $ifNull: [{ $first: "$slotCount.n" }, 0] } } },
    ])
    .toArray();

  const occupancy = occ.map((o) => {
    const oh = o.lot?.openingHours;
    const openMin = !oh || oh.is24h ? 24 * 60 : hhmmToMin(oh.close) - hhmmToMin(oh.open);
    const capacity = o.slots * openMin * opts.days;
    return {
      lotId: String(o._id),
      name: o.lot?.name ?? "Unknown",
      bookings: o.bookings,
      slots: o.slots,
      occupancyPct: capacity ? Math.round((o.bookedMin / capacity) * 1000) / 10 : 0,
    };
  });

  return { from, days: opts.days, ...facets, kpis: facets.kpis[0] ?? null, occupancy };
}
