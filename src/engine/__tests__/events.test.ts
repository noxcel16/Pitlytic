import { describe, it, expect } from "vitest";
import { appendEvents, makeEvent, isValidEvent, sanitizeEvents } from "../events";
import { buildTimeline } from "../investigations";

const T = (h: number, m = 0) => new Date(2026, 11, 12, h, m).getTime();

describe("telemetry events", () => {
  it("ids are deterministic, so appending the same event twice stores it once", () => {
    const e = makeEvent("STINT_STARTED", "stint", "a", T(9));
    const once = appendEvents([], [e]);
    const twice = appendEvents(once, [e]);
    expect(twice).toHaveLength(1);
  });
  it("rejects malformed events", () => {
    expect(isValidEvent({ id: "x" })).toBe(false);
    expect(isValidEvent({ id: "x", type: "STINT_STARTED", entityId: "", timestamp: new Date().toISOString() })).toBe(false);
  });
  it("sanitize drops malformed and duplicate events on load", () => {
    const good = makeEvent("STINT_STARTED", "stint", "a", T(9));
    const out = sanitizeEvents([good, good, { junk: true }, null]);
    expect(out).toHaveLength(1);
  });
  it("sanitize tolerates non-array input", () => {
    expect(sanitizeEvents("nope")).toEqual([]);
  });
});

describe("session timeline", () => {
  it("returns null when no events exist (old sessions)", () => {
    expect(buildTimeline([], "a")).toBeNull();
  });
  it("builds active and pause segments from events", () => {
    const evs = [
      makeEvent("STINT_STARTED", "stint", "a", T(9, 0)),
      makeEvent("STINT_PAUSED", "stint", "a", T(9, 20)),
      makeEvent("STINT_RESUMED", "stint", "a", T(9, 25)),
      makeEvent("STINT_COMPLETED", "stint", "a", T(9, 45), { studyMinutes: 40 }),
    ];
    const seg = buildTimeline(evs, "a")!;
    expect(seg.map(s => s.kind)).toEqual(["active", "pause", "active"]);
    expect(seg[0].endMs - seg[0].startMs).toBe(20 * 60_000);
    expect(seg[1].endMs - seg[1].startMs).toBe(5 * 60_000);
  });
  it("refuses to build a timeline from out-of-order events", () => {
    const evs = [
      makeEvent("STINT_STARTED", "stint", "a", T(9, 30)),
      makeEvent("STINT_PAUSED", "stint", "a", T(9, 0)),
    ];
    expect(buildTimeline(evs, "a")).toBeNull();
  });
  it("ignores a repeated pause (not a second pause segment)", () => {
    const evs = [
      makeEvent("STINT_STARTED", "stint", "a", T(9, 0)),
      makeEvent("STINT_PAUSED", "stint", "a", T(9, 10)),
      makeEvent("STINT_PAUSED", "stint", "a", T(9, 12)),
      makeEvent("STINT_RESUMED", "stint", "a", T(9, 15)),
      makeEvent("STINT_COMPLETED", "stint", "a", T(9, 30)),
    ];
    const seg = buildTimeline(evs, "a")!;
    expect(seg.filter(s => s.kind === "pause")).toHaveLength(1);
  });
});
