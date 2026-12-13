import type { AppData, ExperimentStatus, Stint, StintMode, Task, Subject, Experiment, TelemetryEvent } from "../types";
import { DEFAULT_SETTINGS, DEFAULT_SUBJECTS } from "../data";
import { addDays, localDateKey, startOfDayMs } from "./time";
import { appendEvents, makeEvent } from "./events";

/**
 * Developer sample data. Deterministic (same output every time), so screenshots and tests are repeatable.
 * It is generated on demand and stored under its own key, never inside the user's real data.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const FOCUS = ["poor", "okay", "good", "excellent"] as const;
const DIFF = ["easy", "normal", "hard"] as const;
const NOTES = [
  "Worked through the practice set; two questions still shaky.",
  "Re-read the chapter and wrote a summary.",
  "Past paper section B, marked against the scheme.",
  "Derivations from memory, checked afterwards.",
  "Mostly revision, a short quiz at the end.",
];

export function createSampleData(now: number = Date.now(), days = 60): AppData {
  const rand = rng(20261213);
  const today = localDateKey(now);
  const subjects: Subject[] = DEFAULT_SUBJECTS.map(s => ({ ...s }));
  const subjectIds = subjects.map(s => s.id);
  const stints: Stint[] = [];
  const events: TelemetryEvent[] = [];
  const tasks: Task[] = [];

  let n = 0;
  for (let d = days; d >= 0; d--) {
    const key = addDays(today, -d);
    const weekday = new Date(startOfDayMs(key)).getDay();
    // Skip some days so consistency and gaps look realistic.
    if (rand() < (weekday === 0 ? 0.55 : 0.15)) continue;
    const sessions = 1 + Math.floor(rand() * 3);
    let hour = 8 + Math.floor(rand() * 4);
    for (let k = 0; k < sessions; k++) {
      const subjectId = subjectIds[Math.floor(rand() * subjectIds.length)];
      const mode: StintMode = rand() < 0.7 ? "focus" : rand() < 0.5 ? "pomodoro" : "practice-test";
      const active = 25 + Math.floor(rand() * 50);
      const pit = rand() < 0.6 ? Math.floor(rand() * 14) : 0;
      const planned = rand() < 0.8 ? [25, 45, 50, 60][Math.floor(rand() * 4)] : undefined;
      const start = new Date(startOfDayMs(key) + hour * 3_600_000 + Math.floor(rand() * 20) * 60_000);
      const startMs = start.getTime();
      const endMs = startMs + (active + pit) * 60_000;
      const live = rand() < 0.8;
      const id = `sample-stint-${n++}`;
      const focus = rand() < 0.85 ? FOCUS[Math.min(3, Math.floor(rand() * 4 + (hour < 12 ? 1 : 0)))] : undefined;
      const stint: Stint = {
        id,
        sessionId: live ? id : undefined,
        subjectId,
        mode,
        source: live ? "live" : "retrospective",
        startedAt: new Date(startMs).toISOString(),
        endedAt: new Date(endMs).toISOString(),
        studyMinutes: active,
        pitStopMinutes: pit,
        plannedMinutes: live ? planned : active,
        focus,
        difficulty: DIFF[Math.floor(rand() * 3)],
        accomplishment: rand() < 0.7 ? NOTES[Math.floor(rand() * NOTES.length)] : undefined,
        accomplishmentRating: (rand() < 0.75 ? (1 + Math.floor(rand() * 4)) : undefined) as Stint["accomplishmentRating"],
        createdAt: new Date(endMs).toISOString(),
      };
      stints.push(stint);
      if (live) {
        events.push(makeEvent("STINT_STARTED", "stint", id, startMs, { subjectId, mode, plannedMinutes: planned ?? null }));
        if (pit > 0) {
          const pauseAt = startMs + Math.floor(active / 2) * 60_000;
          events.push(makeEvent("STINT_PAUSED", "stint", id, pauseAt));
          events.push(makeEvent("STINT_RESUMED", "stint", id, pauseAt + pit * 60_000));
        }
        events.push(makeEvent("STINT_COMPLETED", "stint", id, endMs, { studyMinutes: active, pitStopMinutes: pit, stintId: id }));
      }
      hour = Math.min(22, hour + 2 + Math.floor(rand() * 3));
    }
  }

  // One cancelled session, so the cancellation count has something to show.
  const cancelledAt = startOfDayMs(addDays(today, -4)) + 17 * 3_600_000;
  events.push(makeEvent("STINT_STARTED", "stint", "sample-cancelled", cancelledAt, { subjectId: subjectIds[0] }));
  events.push(makeEvent("STINT_CANCELLED", "stint", "sample-cancelled", cancelledAt + 9 * 60_000, { subjectId: subjectIds[0], studyMinutes: 0, pitStopMinutes: 0 }));

  // On purpose: one bad record, so the "excluded from analytics" notice can be tested.
  stints.push({
    id: "sample-invalid", subjectId: subjectIds[1], mode: "focus", source: "live",
    startedAt: "not-a-date", endedAt: new Date(now).toISOString(), studyMinutes: 30, pitStopMinutes: 0,
    createdAt: new Date(now).toISOString(), label: "SAMPLE: invalid on purpose",
  });

  const titles: [string, number, Task["priority"], number][] = [
    ["Integration by parts, set 4", 0, "high", 60],
    ["Lab report: pendulum", 1, "medium", 90],
    ["Organic mechanisms revision", 2, "high", 75],
    ["Essay outline: Macbeth", 3, "medium", 50],
    ["Vectors worksheet", 0, "low", 40],
    ["Kinematics past paper", 1, "high", 80],
    ["Titration practice", 2, "low", 30],
    ["Poetry close reading", 3, "medium", 45],
    ["Limits and continuity", 0, "medium", 35],
    ["Electrostatics summary", 1, "low", 40],
  ];
  titles.forEach(([title, si, priority, est], i) => {
    const due = addDays(today, (i % 5) - 1);
    const done = i < 4;
    tasks.push({
      id: `sample-task-${i}`,
      title,
      subjectId: subjectIds[si],
      priority,
      dueDate: due,
      estimatedMinutes: est,
      actualMinutes: done ? est : Math.floor(est / 3),
      status: done ? "done" : i === 4 ? "in-progress" : "todo",
      createdAt: new Date(startOfDayMs(addDays(today, -20))).toISOString(),
      completedAt: done ? new Date(startOfDayMs(addDays(today, -(i + 1))) + 12 * 3_600_000).toISOString() : undefined,
    });
  });

  const experiments: Experiment[] = [
    {
      id: "sample-exp-1",
      name: "Morning vs evening focus",
      hypothesis: "Morning sessions give higher focus ratings.",
      variable: "time_of_day",
      status: "draft" as ExperimentStatus,
      createdAt: new Date(now).toISOString(),
      baselineStart: addDays(today, -40), baselineEnd: addDays(today, -21),
      trialStart: addDays(today, -20), trialEnd: today,
      baselineFilter: { periods: ["evening"] }, trialFilter: { periods: ["morning"] },
      outcomes: ["focus_mean", "avg_session_min"],
    },
  ];

  return {
    schemaVersion: 4,
    subjects,
    tasks,
    stints,
    practiceTests: [],
    objectives: [],
    campaigns: [{
      id: "sample-campaign-1",
      name: "Mid-term push",
      startDate: addDays(today, -30),
      endDate: addDays(today, 30),
      targetMinutes: 2400,
      objectiveIds: [],
      goalIds: [],
      createdAt: new Date(startOfDayMs(addDays(today, -30))).toISOString(),
    }],
    goals: [],
    offDays: [],
    events: appendEvents([], events),
    experiments,
    settings: { ...DEFAULT_SETTINGS, userName: "Sample student", studyTargetMinutes: 180, backgroundStyle: "minimal" },
    activeStint: null,
  };
}
