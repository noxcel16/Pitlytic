import { describe, it, expect } from "vitest";
import { fiveAxes } from "../metrics";
import { normaliseStints } from "../normalise";
import { DEFAULT_SUBJECTS } from "../../data";
import type { Stint } from "../../types";

const now = new Date(2026, 11, 12, 18).getTime();
const mk = (i: number, daysAgo: number, over: Partial<Stint> = {}): Stint => {
  const start = new Date(2026, 11, 12 - daysAgo, 9, 0).getTime() + i;
  return {
    id: `s${i}`, subjectId: DEFAULT_SUBJECTS[i % 2].id, mode: "focus", source: "live",
    startedAt: new Date(start).toISOString(), endedAt: new Date(start + 45 * 60_000).toISOString(),
    studyMinutes: 40, pitStopMinutes: 5, createdAt: "x", ...over,
  };
};
const get = (stints: Stint[]) => fiveAxes(normaliseStints(stints, DEFAULT_SUBJECTS).stints, now);

describe("five-axis profile", () => {
  it("zero sessions: every axis is null, none drawn as zero", () => {
    const axes = get([]);
    expect(axes.every(a => a.score === null)).toBe(true);
  });
  it("one session: no axis is invented", () => {
    const axes = get([mk(0, 0)]);
    expect(axes.find(a => a.id === "focus")!.score).toBeNull();
    expect(axes.find(a => a.id === "planning")!.score).toBeNull();
  });
  it("missing focus ratings are excluded, not counted as a neutral 70 (v0.3 bug)", () => {
    const axes = get(Array.from({ length: 10 }, (_, i) => mk(i, i)));
    expect(axes.find(a => a.id === "focus")!.score).toBeNull();
  });
  it("focus score maps the 1–4 mean onto 0–100", () => {
    const stints = [0, 1, 2, 3].map(i => mk(i, i, { focus: "excellent" }));
    expect(get(stints).find(a => a.id === "focus")!.score).toBe(100);
  });
  it("consistency needs 7 days of history", () => {
    const short = get([mk(0, 0), mk(1, 1)]);
    expect(short.find(a => a.id === "consistency")!.score).toBeNull();
    const long = get(Array.from({ length: 14 }, (_, i) => mk(i, i)));
    expect(long.find(a => a.id === "consistency")!.score).toBe(100);
  });
  it("planning accuracy only counts live sessions with a plan", () => {
    const stints = [0, 1, 2].map(i => mk(i, i, { plannedMinutes: 45, source: "live" }));
    const retro = mk(3, 3, { source: "retrospective", plannedMinutes: 40 });
    const axes = get([...stints, retro]);
    expect(axes.find(a => a.id === "planning")!.n).toBe(3);
  });
});
