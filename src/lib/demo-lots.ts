/** The three demo lots. Shared by scripts/seed.ts and lib/cleanup.ts. */
export const DEMO_LOTS = [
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
