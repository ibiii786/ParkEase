import type { Document, ObjectId } from "mongodb";
import { BLOCKING_STATUSES } from "./config";
import { cols } from "./db";

export interface LotSummary {
  _id: string;
  name: string;
  address: string;
  city: string;
  location: { coordinates: [number, number] };
  openingHours: { open: string; close: string; is24h: boolean };
  amenities: string[];
  floors: { code: string; name: string }[];
  totalSlots: number;
  freeNow: number;
  minPrice: number | null;
  distanceKm?: number;
}

/**
 * Lots with live "free right now" counts.
 * - q    -> $text search on name/address/city (text index)
 * - near -> $geoNear on the 2dsphere index, sorted by distance
 */
export async function listLots(opts: { q?: string; near?: [number, number]; includeInactive?: boolean } = {}): Promise<LotSummary[]> {
  const { lots, slots, reservations } = await cols();
  const base: Document = opts.includeInactive ? {} : { isActive: true };

  let pipeline: Document[];
  if (opts.near) {
    pipeline = [
      { $geoNear: { near: { type: "Point", coordinates: opts.near }, distanceField: "distanceM", spherical: true, query: base } },
    ];
  } else if (opts.q) {
    pipeline = [{ $match: { ...base, $text: { $search: opts.q } } }, { $sort: { score: { $meta: "textScore" } } }];
  } else {
    pipeline = [{ $match: base }, { $sort: { name: 1 } }];
  }
  const found = await lots.aggregate(pipeline).toArray();
  if (!found.length) return [];
  const ids = found.map((l) => l._id as ObjectId);
  const now = new Date();

  const [slotStats, busyNow] = await Promise.all([
    slots
      .aggregate([
        { $match: { lotId: { $in: ids } } },
        {
          $group: {
            _id: "$lotId",
            total: { $sum: 1 },
            active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
            minPrice: { $min: "$pricePerHour" },
          },
        },
      ])
      .toArray(),
    reservations
      .aggregate([
        { $match: { lotId: { $in: ids }, status: { $in: [...BLOCKING_STATUSES] }, startTime: { $lte: now }, endTime: { $gt: now } } },
        { $group: { _id: "$lotId", slots: { $addToSet: "$slotId" } } },
        { $project: { busy: { $size: "$slots" } } },
      ])
      .toArray(),
  ]);
  const stat = new Map(slotStats.map((s) => [String(s._id), s]));
  const busy = new Map(busyNow.map((b) => [String(b._id), b.busy as number]));

  return found.map((l) => {
    const s = stat.get(String(l._id));
    return {
      _id: String(l._id),
      name: l.name,
      address: l.address,
      city: l.city,
      location: l.location,
      openingHours: l.openingHours,
      amenities: l.amenities ?? [],
      floors: l.floors,
      totalSlots: s?.total ?? 0,
      freeNow: Math.max(0, (s?.active ?? 0) - (busy.get(String(l._id)) ?? 0)),
      minPrice: s?.minPrice ?? null,
      ...(l.distanceM !== undefined ? { distanceKm: Math.round(l.distanceM / 100) / 10 } : {}),
    };
  });
}
