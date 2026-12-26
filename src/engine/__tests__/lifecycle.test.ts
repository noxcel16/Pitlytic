import { describe, it, expect } from "vitest";
import { calculateActiveStintTimes, pauseStint, resumeStint, finalizeStint } from "../lifecycle";
import type { ActiveStint } from "../../types";

const base = (over: Partial<ActiveStint> = {}): ActiveStint => ({
  id: "active-1", subjectId: "s", mode: "focus", source: "live",
  startedAt: new Date(0).toISOString(), accumulatedPitMs: 0, ...over,
});
const MIN = 60_000;

describe("session timing", () => {
  it("counts all time as study when never paused", () => {
    const t = calculateActiveStintTimes(base(), 10 * MIN);
    expect(t.elapsedStudyMs).toBe(10 * MIN);
    expect(t.elapsedPitMs).toBe(0);
  });
  it("pauses do not count as study time", () => {
    const a = base({ accumulatedPitMs: 4 * MIN });
    const t = calculateActiveStintTimes(a, 10 * MIN);
    expect(t.elapsedStudyMs).toBe(6 * MIN);
    expect(t.elapsedPitMs).toBe(4 * MIN);
  });
  it("counts an open pause up to now", () => {
    const a = base({ pitStartedAt: new Date(6 * MIN).toISOString() });
    const t = calculateActiveStintTimes(a, 10 * MIN);
    expect(t.isInPit).toBe(true);
    expect(t.elapsedStudyMs).toBe(6 * MIN);
  });
  it("a pause can never exceed the whole session (clock skew / corrupt data)", () => {
    const a = base({ accumulatedPitMs: 999 * MIN });
    const t = calculateActiveStintTimes(a, 10 * MIN);
    expect(t.elapsedStudyMs).toBe(0);
    expect(t.elapsedPitMs).toBe(10 * MIN);
  });
  it("invalid start time gives zero, not NaN", () => {
    const t = calculateActiveStintTimes(base({ startedAt: "garbage" }), 10 * MIN);
    expect(Number.isNaN(t.elapsedStudyMs)).toBe(false);
  });
  it("no active stint gives all zeros", () => {
    expect(calculateActiveStintTimes(null).elapsedStudyMs).toBe(0);
  });
});

describe("state transitions", () => {
  it("pause then resume banks the pause duration", () => {
    const p = pauseStint(base(), 5 * MIN);
    expect(p.ok).toBe(true);
    const r = resumeStint(p.stint, 8 * MIN);
    expect(r.ok).toBe(true);
    expect(r.stint.accumulatedPitMs).toBe(3 * MIN);
    expect(r.stint.pitStartedAt).toBeUndefined();
  });
  it("double pause is rejected and does not reset the pause start", () => {
    const p = pauseStint(base(), 5 * MIN);
    const again = pauseStint(p.stint, 7 * MIN);
    expect(again.ok).toBe(false);
    expect(again.stint.pitStartedAt).toBe(p.stint.pitStartedAt);
  });
  it("resume without pause is rejected", () => {
    const r = resumeStint(base(), 5 * MIN);
    expect(r.ok).toBe(false);
  });
  it("finalize keeps sub-minute sessions at their real length", () => {
    const f = finalizeStint(base(), 10_000);
    expect(f.studyMinutes).toBeCloseTo(10 / 60, 5);
  });
  it("finalize keeps seconds, not whole minutes", () => {
    // 2 min 30 s of study
    const f = finalizeStint(base(), 150_000);
    expect(f.studyMinutes).toBeCloseTo(2.5, 5);
  });
  it("finalize separates study and pit minutes", () => {
    const f = finalizeStint(base({ accumulatedPitMs: 10 * MIN }), 40 * MIN);
    expect(f.studyMinutes).toBe(30);
    expect(f.pitStopMinutes).toBe(10);
  });
});
