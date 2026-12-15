import { ObjectId } from "mongodb";
import type { SlotDoc } from "./types";

/** Default layout: row A starts with 2 disabled bays and ends with 2 EV chargers; the last row is for bikes. */
export function generateSlots(lotId: ObjectId, f: { code: string; rows: number; cols: number; pricePerHour: number }): SlotDoc[] {
  const out: SlotDoc[] = [];
  for (let r = 0; r < f.rows; r++) {
    for (let c = 0; c < f.cols; c++) {
      let type: SlotDoc["type"] = "car";
      if (r === 0 && c < 2) type = "disabled";
      else if (r === 0 && c >= f.cols - 2 && f.cols > 4) type = "ev";
      else if (r === f.rows - 1 && f.rows >= 3) type = "bike";
      const price = type === "bike" ? Math.round(f.pricePerHour * 0.4) : type === "ev" ? Math.round(f.pricePerHour * 1.25) : f.pricePerHour;
      out.push({
        _id: new ObjectId(),
        lotId,
        floor: f.code,
        code: `${f.code}-${String.fromCharCode(65 + r)}${String(c + 1).padStart(2, "0")}`,
        type,
        pricePerHour: price,
        status: "active",
        position: { row: r, col: c },
        version: 0,
      });
    }
  }
  return out;
}
