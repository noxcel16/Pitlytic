import { describe, it, expect } from "vitest";
import { beforeAfter, computeExperiment, detectAnomalies, experimentPeriodsValid, fingerprint, timeLeakage, summarisePeriod } from "../investigations";
import { normaliseStints } from "../normalise";
import { DEFAULT_SUBJECTS } from "../../data";
import type { Experiment, Stint, Task } from "../../types";

const day = (y: number, mo: number, d: number) => `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const mk = (id: string, y: number, mo: number, d: number, hour: number, over: Partial<Stint> = {}): Stint => {
  const start = new Date(y, mo - 1, d, hour, 0).getTime();
  return {
    id, subjectId: DEFAULT_SUBJECTS[0].id, mode: "focus", source: "live",
    startedAt: new Date(start).toISOString(), endedAt: new Date(start + 60 * 60_000).toISOString(),
    studyMinutes: 45, pitStopMinutes: 0, createdAt: "x", ...over,
  };
};
const norm = (s: Stint[]) => normaliseStints(s, DEFAULT_SUBJECTS).stints;

describe("before / after", () => {
  it("zero denominator gives null percentage, not Infinity", () => {
    const stints = norm([mk("b", 2026, 12, 12, 10)]);
    const r = beforeAfter(stints, { start: day(2026, 12, 1), end: day(2026, 12, 5) }, { start: day(2026, 12, 6), end: day(2026, 12, 12) });
    const row = r.rows.find(x => x.metric === "activeMin")!;
    expect(row.a).toBe(0);
    expect(row.pct).toBeNull();
  });
  it("never calls a neutral metric an improvement", () => {
    const stints = norm([mk("a", 2026, 12, 1, 10), mk("b", 2026, 12, 10, 10, { studyMinutes: 90 })]);
    const r = beforeAfter(stints, { start: day(2026, 12, 1), end: day(2026, 12, 5) }, { start: day(2026, 12, 9), end: day(2026, 12, 12) });
    expect(r.rows.find(x => x.metric === "activeMin")!.verdict).toBe("neutral");
  });
  it("missing ratings are not comparable, not zero", () => {
    const stints = norm([mk("a", 2026, 12, 1, 10), mk("b", 2026, 12, 10, 10)]);
    const r = beforeAfter(stints, { start: day(2026, 12, 1), end: day(2026, 12, 5) }, { start: day(2026, 12, 9), end: day(2026, 12, 12) });
    expect(r.rows.find(x => x.metric === "focus")!.verdict).toBe("not-comparable");
  });
});

describe("fingerprint", () => {
  it("reports sample size and reliability honestly", () => {
    const f = fingerprint(norm([mk("a", 2026, 12, 10, 9)]), { start: day(2026, 12, 1), end: day(2026, 12, 12) });
    expect(f.sampleSize).toBe(1);
    expect(f.reliability).toBe("insufficient");
  });
  it("empty period yields null summaries, not zeros", () => {
    const f = fingerprint([], { start: day(2026, 12, 1), end: day(2026, 12, 12) });
    expect(f.medianSessionMin).toBeNull();
    expect(f.dominantPeriod).toBeNull();
  });
});

describe("time leakage", () => {
  it("gives no statement with fewer than 3 planned sessions", () => {
    const stints = norm([mk("a", 2026, 12, 10, 9, { plannedMinutes: 60 })]);
    const t = timeLeakage(stints, [], [] as Task[], { start: day(2026, 12, 1), end: day(2026, 12, 12) });
    expect(t.statement).toBeNull();
  });
  it("states the gap only when supported by data", () => {
    const stints = norm([1, 2, 3].map(i => mk(`p${i}`, 2026, 12, i, 9, { plannedMinutes: 60, studyMinutes: 30 })));
    const t = timeLeakage(stints, [], [] as Task[], { start: day(2026, 12, 1), end: day(2026, 12, 12) });
    expect(t.statement).toContain("lower than planned");
  });
  it("cancelled count is null when no history exists, not zero", () => {
    const t = timeLeakage([], [], [] as Task[], { start: day(2026, 12, 1), end: day(2026, 12, 12) });
    expect(t.cancelledSessions).toBeNull();
  });
});

describe("anomalies", () => {
  it("does not flag anything with less than 14 days of history", () => {
    const stints = norm([mk("a", 2026, 12, 10, 9, { studyMinutes: 500 }), mk("b", 2026, 12, 11, 9)]);
    const r = detectAnomalies(stints, new Date(2026, 11, 12, 12).getTime());
    expect(r.enoughHistory).toBe(false);
    expect(r.anomalies).toHaveLength(0);
  });
  it("flags an unusually long session and explains why", () => {
    const base = Array.from({ length: 20 }, (_, i) => mk(`n${i}`, 2026, 11, 20 + (i % 10), 9, { studyMinutes: 40 + (i % 3) }));
    const stints = norm([...base, mk("big", 2026, 12, 11, 9, { studyMinutes: 300 })]);
    const r = detectAnomalies(stints, new Date(2026, 11, 12, 12).getTime());
    expect(r.enoughHistory).toBe(true);
    const hit = r.anomalies.find(a => a.value === 300);
    expect(hit?.reason).toContain("above your median");
  });
});

describe("experiments", () => {
  const exp = (over: Partial<Experiment> = {}): Experiment => ({
    id: "e", name: "n", hypothesis: "h", variable: "time_of_day", status: "running", createdAt: "x",
    baselineStart: day(2026, 11, 1), baselineEnd: day(2026, 11, 30),
    trialStart: day(2026, 12, 1), trialEnd: day(2026, 12, 12),
    baselineFilter: {}, trialFilter: {}, outcomes: ["avg_session_min"], ...over,
  });
  it("rejects overlapping periods", () => {
    expect(experimentPeriodsValid(exp({ trialStart: day(2026, 11, 15) }))).toContain("overlap");
  });
  it("rejects reversed periods", () => {
    expect(experimentPeriodsValid(exp({ baselineEnd: day(2026, 10, 1) }))).toContain("ends before");
  });
  it("reports unreliable with too few sessions and never claims a result", () => {
    const stints = norm([mk("a", 2026, 11, 5, 9), mk("b", 2026, 12, 5, 9)]);
    const r = computeExperiment(exp(), stints);
    expect(r.outcomes[0].reliable).toBe(false);
    expect(r.headline).toContain("Too few");
  });
  it("always includes the causation limitation", () => {
    const r = computeExperiment(exp(), []);
    expect(r.limitations.join(" ")).toMatch(/not proof of cause/);
  });
});

describe("summaries", () => {
  it("period summary of nothing is null-safe", () => {
    const s = summarisePeriod([], { start: day(2026, 12, 1), end: day(2026, 12, 2) });
    expect(s.avgSessionMin).toBeNull();
    expect(s.pauseRatio).toBeNull();
    expect(s.sessions).toBe(0);
  });
});
