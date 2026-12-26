import { describe, it, expect } from "vitest";
import { countdownState, milestoneKey, POMODORO_WORK_MS, POMODORO_BREAK_MS } from "../countdown";
import type { ActiveStint } from "../../types";

const T0 = Date.parse("2026-12-14T10:00:00.000Z");
const base = (over: Partial<ActiveStint>): ActiveStint => ({
  id: "s1",
  subjectId: "math",
  mode: "focus",
  source: "live",
  startedAt: new Date(T0).toISOString(),
  plannedMinutes: 45,
  accumulatedPitMs: 0,
  ...over,
});
const at = (min: number) => T0 + min * 60_000;

describe("pomodoro", () => {
  const s = base({ mode: "pomodoro" });
  it("counts down the first work block", () => {
    const c = countdownState(s, at(10));
    expect(c.kind).toBe("pomodoro");
    expect(c.label).toBe("Work block 1");
    expect(c.remainingMs).toBe(POMODORO_WORK_MS - 10 * 60_000);
  });
  it("fires a milestone once the first block is done", () => {
    expect(milestoneKey(s, at(24))).toBeNull();
    expect(milestoneKey(s, at(25))).toBe("work:1");
    expect(milestoneKey(s, at(40))).toBe("work:1");
    expect(milestoneKey(s, at(50))).toBe("work:2");
  });
  it("counts the break down and fires when it ends", () => {
    const paused = base({ mode: "pomodoro", pitStartedAt: new Date(at(25)).toISOString() });
    const c = countdownState(paused, at(27));
    expect(c.label).toBe("Break");
    expect(c.remainingMs).toBe(POMODORO_BREAK_MS - 2 * 60_000);
    expect(milestoneKey(paused, at(29))).toBeNull();
    expect(milestoneKey(paused, at(30))).toBe(`break:${paused.pitStartedAt}`);
  });
});

describe("practice test", () => {
  const s = base({ mode: "practice-test", plannedMinutes: 60 });
  it("shows time left and fires at the limit", () => {
    const c = countdownState(s, at(20));
    expect(c.kind).toBe("practice-test");
    expect(c.remainingMs).toBe(40 * 60_000);
    expect(c.overMs).toBe(0);
    expect(milestoneKey(s, at(59))).toBeNull();
    expect(milestoneKey(s, at(60))).toBe("test-end:s1");
  });
  it("tracks overtime after the limit", () => {
    const c = countdownState(s, at(65));
    expect(c.label).toBe("Time is up");
    expect(c.remainingMs).toBe(0);
    expect(c.overMs).toBe(5 * 60_000);
  });
});

describe("focus", () => {
  it("has no countdown or milestones", () => {
    expect(countdownState(base({}), at(30)).kind).toBe("none");
    expect(milestoneKey(base({}), at(300))).toBeNull();
  });
});

describe("custom pomodoro durations", () => {
  it("uses the configured work and break lengths", () => {
    const s = base({ mode: "pomodoro", workMinutes: 50, breakMinutes: 10 });
    expect(countdownState(s, at(10)).remainingMs).toBe(40 * 60_000);
    expect(milestoneKey(s, at(49))).toBeNull();
    expect(milestoneKey(s, at(50))).toBe("work:1");
    const paused = { ...s, pitStartedAt: new Date(at(50)).toISOString() };
    expect(milestoneKey(paused, at(59))).toBeNull();
    expect(milestoneKey(paused, at(60))).toBe(`break:${paused.pitStartedAt}`);
  });
  it("falls back to 25 and 5 when not set", () => {
    const s = base({ mode: "pomodoro" });
    expect(milestoneKey(s, at(25))).toBe("work:1");
  });
});

describe("short practice tests", () => {
  it("supports a 1-minute practice test", () => {
    const s = base({ mode: "practice-test", plannedMinutes: 1 });
    expect(milestoneKey(s, at(0.5))).toBeNull();
    expect(milestoneKey(s, at(1))).toBe("test-end:s1");
  });
});
