import { describe, it, expect } from "vitest";
import { localDateKey, addDays, diffDays, enumerateDays, periodOfDay, isDateKey, weekStartKey, endOfDayMs, startOfDayMs } from "../time";

// Local constructors keep these tests independent of the machine's timezone.
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

describe("local dates", () => {
  it("files a 1 AM session under its own local day, not the previous UTC day", () => {
    expect(localDateKey(at(2026, 12, 12, 1, 0))).toBe("2026-12-12");
  });
  it("pads months and days", () => {
    expect(localDateKey(at(2026, 1, 5, 9))).toBe("2026-01-05");
  });
  it("rejects impossible dates", () => {
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-12-12")).toBe(true);
    expect(isDateKey("12/12/2026")).toBe(false);
  });
  it("adds and diffs calendar days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-02-27", "2026-03-01")).toBe(2);
  });
  it("enumerates inclusive ranges and returns [] for reversed ranges", () => {
    expect(enumerateDays("2026-12-30", "2027-01-01")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(enumerateDays("2026-12-05", "2026-12-01")).toEqual([]);
  });
  it("finds Monday as the week start", () => {
    expect(weekStartKey("2026-12-13")).toBe("2026-12-07"); // a Sunday -> previous Monday
    expect(weekStartKey("2026-12-07")).toBe("2026-12-07");
  });
  it("classifies day periods", () => {
    expect(periodOfDay(1)).toBe("night");
    expect(periodOfDay(9)).toBe("morning");
    expect(periodOfDay(18)).toBe("evening");
  });
  it("day bounds span exactly one local day", () => {
    expect(endOfDayMs("2026-12-12")).toBe(startOfDayMs("2026-12-13") - 1);
  });
});
