import { describe, it, expect } from "vitest";
import { pauseShare } from "../normalise";

describe("pauseShare", () => {
  it("is the paused share for a timed session", () => {
    expect(pauseShare({ source: "live", pauseMin: 10, elapsedMin: 40 })).toBe(0.25);
  });
  it("leaves past-logged sessions out, with or without a typed pause", () => {
    expect(pauseShare({ source: "retrospective", pauseMin: 0, elapsedMin: 40 })).toBeNull();
    expect(pauseShare({ source: "retrospective", pauseMin: 10, elapsedMin: 40 })).toBeNull();
  });
});
