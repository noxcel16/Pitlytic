import { describe, it, expect } from "vitest";
import { normaliseStints, MAX_PLAUSIBLE_ACTIVE_MIN, UNASSIGNED_SUBJECT_ID } from "../normalise";
import type { Stint, Subject } from "../../types";
import { DEFAULT_SUBJECTS } from "../../data";

const stint = (over: Partial<Stint> = {}): Stint => ({
  id: "s1", subjectId: "subj-math", mode: "focus", source: "live",
  startedAt: new Date(2026, 11, 12, 9, 0).toISOString(),
  endedAt: new Date(2026, 11, 12, 9, 45).toISOString(),
  studyMinutes: 40, pitStopMinutes: 5, plannedMinutes: 45, createdAt: "x", ...over,
});
const subjects: Subject[] = DEFAULT_SUBJECTS;

describe("normalisation and validation", () => {
  it("keeps a valid stint", () => {
    const r = normaliseStints([stint()], subjects);
    expect(r.stints).toHaveLength(1);
    expect(r.excluded).toHaveLength(0);
  });
  it("excludes duplicate ids, keeping the first", () => {
    const r = normaliseStints([stint(), stint()], subjects);
    expect(r.stints).toHaveLength(1);
    expect(r.excluded[0].reason).toBe("duplicate-id");
  });
  it("excludes invalid timestamps", () => {
    const r = normaliseStints([stint({ startedAt: "not a date" })], subjects);
    expect(r.excluded[0].reason).toBe("invalid-start");
  });
  it("excludes end before start", () => {
    const r = normaliseStints([stint({ endedAt: new Date(2026, 11, 12, 8).toISOString() })], subjects);
    expect(r.excluded[0].reason).toBe("end-before-start");
  });
  it("excludes zero study minutes", () => {
    expect(normaliseStints([stint({ studyMinutes: 0 })], subjects).excluded[0].reason).toBe("non-positive-study");
  });
  it("excludes implausibly long sessions (forgotten timer)", () => {
    const r = normaliseStints([stint({ studyMinutes: MAX_PLAUSIBLE_ACTIVE_MIN + 1 })], subjects);
    expect(r.excluded[0].reason).toBe("implausibly-long");
  });
  it("a zero planned duration is treated as no plan, not as zero", () => {
    const r = normaliseStints([stint({ plannedMinutes: 0 })], subjects);
    expect(r.stints[0].plannedMin).toBeNull();
  });
  it("retrospective entries never carry a plan", () => {
    const r = normaliseStints([stint({ source: "retrospective", plannedMinutes: 40 })], subjects);
    expect(r.stints[0].plannedMin).toBeNull();
  });
  it("unknown subjects are kept under Unassigned, not dropped", () => {
    const r = normaliseStints([stint({ subjectId: "deleted-subject" })], subjects);
    expect(r.stints[0].subjectId).toBe(UNASSIGNED_SUBJECT_ID);
  });
  it("missing ratings stay null rather than zero", () => {
    const r = normaliseStints([stint()], subjects);
    expect(r.stints[0].focus).toBeNull();
    expect(r.stints[0].accomplishment).toBeNull();
  });
  it("warns when timestamps are shorter than recorded study+pause", () => {
    const r = normaliseStints([stint({ endedAt: new Date(2026, 11, 12, 9, 10).toISOString() })], subjects);
    expect(r.warnings.length).toBe(1);
  });
  it("sorts by start time", () => {
    const late = stint({ id: "late", startedAt: new Date(2026, 11, 12, 20).toISOString(), endedAt: new Date(2026, 11, 12, 21).toISOString() });
    const r = normaliseStints([late, stint()], subjects);
    expect(r.stints.map(s => s.id)).toEqual(["s1", "late"]);
  });
  it("zero sessions gives an empty, valid result", () => {
    const r = normaliseStints([], subjects);
    expect(r.stints).toEqual([]);
    expect(r.excluded).toEqual([]);
  });
});
