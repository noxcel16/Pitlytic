import { describe, it, expect } from "vitest";
import { formatMinutes, formatMinutesShort } from "../format";

describe("formatMinutes", () => {
  it("shows seconds under a minute", () => { expect(formatMinutes(10 / 60)).toBe("10 s"); });
  it("shows whole minutes when there are no seconds", () => { expect(formatMinutes(25)).toBe("25 min"); });
  it("shows minutes and seconds", () => { expect(formatMinutes(2.5)).toBe("2 min 30 s"); });
  it("handles missing values", () => { expect(formatMinutes(null)).toBe("—"); });
  it("short form", () => { expect(formatMinutesShort(2.5)).toBe("2m 30s"); expect(formatMinutesShort(0.5)).toBe("30s"); });
});
