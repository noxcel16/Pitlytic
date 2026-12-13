import { describe, it, expect } from "vitest";
import { migrateAppData, CURRENT_SCHEMA_VERSION } from "../migrate";
import { DEFAULT_SUBJECTS } from "../../data";

const v3 = {
  subjects: DEFAULT_SUBJECTS,
  tasks: [{ id: "t1" }],
  stints: [{ id: "s1", startedAt: new Date(2026, 11, 1, 9).toISOString(), endedAt: new Date(2026, 11, 1, 10).toISOString(), studyMinutes: 40, pitStopMinutes: 5, subjectId: "subj-math", mode: "focus", source: "live", createdAt: "x" }],
  practiceTests: [], objectives: [], campaigns: [], goals: [], offDays: [],
  settings: { userName: "Test" },
};

describe("schema migration", () => {
  it("keeps every existing record and reports the schema jump", () => {
    const r = migrateAppData(v3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.stints).toHaveLength(1);
    expect(r.data.tasks).toHaveLength(1);
    expect(r.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(r.report.fromVersion).toBe(3);
  });
  it("keeps the user's own settings over defaults", () => {
    const r = migrateAppData(v3);
    expect(r.ok && r.data.settings.userName).toBe("Test");
  });
  it("rejects non-object input without changing anything", () => {
    expect(migrateAppData("hello").ok).toBe(false);
    expect(migrateAppData([]).ok).toBe(false);
  });
  it("rejects a collection that is not a list", () => {
    expect(migrateAppData({ ...v3, stints: "oops" }).ok).toBe(false);
  });
  it("drops malformed telemetry events and says how many", () => {
    const r = migrateAppData({ ...v3, events: [{ junk: 1 }, null] });
    expect(r.ok && r.report.droppedEvents).toBe(2);
  });
  it("warns, rather than rejects, data from a newer version", () => {
    const r = migrateAppData({ ...v3, schemaVersion: 99 });
    expect(r.ok && r.report.warnings.join(" ")).toMatch(/newer version/);
  });
});
