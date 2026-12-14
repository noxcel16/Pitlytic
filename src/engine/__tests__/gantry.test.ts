import { describe, it, expect } from "vitest";
import { gantrySchedule, GANTRY_HOLD_MIN_MS, GANTRY_HOLD_MAX_MS } from "../gantry";

describe("gantry schedule", () => {
  it("lights come on one per second", () => {
    expect(gantrySchedule(() => 0.5).lightTimes).toEqual([1000, 2000, 3000, 4000, 5000]);
  });
  it("hold is 0.2 s at the low end and 3.0 s at the high end", () => {
    expect(gantrySchedule(() => 0).holdMs).toBe(GANTRY_HOLD_MIN_MS);
    expect(gantrySchedule(() => 1).holdMs).toBe(GANTRY_HOLD_MAX_MS);
    expect(gantrySchedule(() => 0).lightsOutAt).toBe(5200);
    expect(gantrySchedule(() => 1).lightsOutAt).toBe(8000);
  });
  it("clamps out-of-range random values", () => {
    expect(gantrySchedule(() => -5).holdMs).toBe(200);
    expect(gantrySchedule(() => 9).holdMs).toBe(3000);
  });
});
