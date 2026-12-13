import type { SensorRow } from "./types";

export type ParseResult = { rows: SensorRow[]; errors: string[] };

const HEADER = "datetime,machineid,volt,rotate,pressure,vibration";

/** Parses pasted CSV rows: datetime,machineID,volt,rotate,pressure,vibration. A header line is optional. */
export function parseSensorCsv(text: string): ParseResult {
  const rows: SensorRow[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const n = i + 1;
    const cells = line.split(/[,\t;]/).map((c) => c.trim());
    if (cells.join(",").toLowerCase() === HEADER) return;
    if (cells.length !== 6) {
      errors.push(`Line ${n}: expected 6 values (datetime, machineID, volt, rotate, pressure, vibration), found ${cells.length}.`);
      return;
    }
    const [dt, id, volt, rotate, pressure, vibration] = cells;
    if (Number.isNaN(new Date(dt.replace(" ", "T")).getTime())) {
      errors.push(`Line ${n}: "${dt}" is not a date. Use a format like 2015-12-31 23:00:00.`);
      return;
    }
    const machineID = Number(id);
    if (!Number.isInteger(machineID) || machineID < 1) {
      errors.push(`Line ${n}: machineID "${id}" must be a whole number such as 4.`);
      return;
    }
    const nums = [volt, rotate, pressure, vibration].map(Number);
    const bad = [volt, rotate, pressure, vibration].findIndex(
      (v, k) => v === "" || Number.isNaN(nums[k]),
    );
    if (bad >= 0) {
      const names = ["volt", "rotate", "pressure", "vibration"];
      errors.push(`Line ${n}: ${names[bad]} must be a number.`);
      return;
    }
    rows.push({
      datetime: dt.replace("T", " "),
      machineID,
      volt: nums[0],
      rotate: nums[1],
      pressure: nums[2],
      vibration: nums[3],
    });
  });
  if (lines.length === 0) errors.push("Paste at least one row first.");
  return { rows, errors };
}
