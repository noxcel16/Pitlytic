import type { AppData, DayPeriod, Stint, StintMode, Subject } from "../types";
import { hourOfDay, localDateKey, parseTimestamp, periodOfDay } from "./time";

/** Stints longer than this are treated as a forgotten running timer, not real study. */
export const MAX_PLAUSIBLE_ACTIVE_MIN = 16 * 60;
/** If start/end timestamps disagree with study+pit minutes by more than this, we only warn. */
export const TIMESTAMP_SLACK_MIN = 5;

export const FOCUS_VALUE = { poor: 1, okay: 2, good: 3, excellent: 4 } as const;
export const DIFFICULTY_VALUE = { easy: 1, normal: 2, hard: 3 } as const;

export const UNASSIGNED_SUBJECT_ID = "__unassigned__";
export const UNASSIGNED_SUBJECT_NAME = "Unassigned";

export interface NormStint {
  id: string;
  sessionId?: string;
  subjectId: string;
  subjectName: string;
  taskId?: string;
  mode: StintMode;
  source: "live" | "retrospective";
  startMs: number;
  endMs: number;
  localDate: string;
  hour: number;
  period: DayPeriod;
  activeMin: number;
  pauseMin: number;
  /** active + paused. Deliberately NOT end - start, which can include time the timer was not running. */
  elapsedMin: number;
  /** Only live sessions carry a real plan. Retrospective entries copy "planned = actual" and are ignored. */
  plannedMin: number | null;
  focus: number | null; // 1-4
  difficulty: number | null; // 1-3
  accomplishment: number | null; // 1-4
  notes?: string;
  label?: string;
  raw: Stint;
}

export type ExclusionReason =
  | "duplicate-id"
  | "invalid-start"
  | "invalid-end"
  | "end-before-start"
  | "invalid-study-minutes"
  | "invalid-pause-minutes"
  | "non-positive-study"
  | "implausibly-long";

export interface ExcludedRecord {
  id: string;
  reason: ExclusionReason;
  detail: string;
}

export interface NormalisedData {
  stints: NormStint[];
  excluded: ExcludedRecord[];
  warnings: string[];
}

const REASON_TEXT: Record<ExclusionReason, string> = {
  "duplicate-id": "Duplicate record (same id as an earlier stint)",
  "invalid-start": "Start time is missing or not a valid date",
  "invalid-end": "End time is missing or not a valid date",
  "end-before-start": "End time is before start time",
  "invalid-study-minutes": "Study minutes is not a number",
  "invalid-pause-minutes": "Pause minutes is not a number",
  "non-positive-study": "Study minutes is zero or negative",
  "implausibly-long": `Active time exceeds ${MAX_PLAUSIBLE_ACTIVE_MIN / 60} hours`,
};

function ratingOrNull(v: unknown, lo: number, hi: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null;
}

/**
 * Validation + normalisation layer (pipeline stages 2 and 3). Nothing is deleted from storage:
 * records that cannot be trusted are excluded from analytics and reported in `excluded`.
 */
/**
 * Share of a session spent paused, or null when pauses were not timed. Past-logged entries
 * are left out: their pause field defaults to 0, so "no breaks" and "not filled in" look alike.
 */
export function pauseShare(s: { source: string; pauseMin: number; elapsedMin: number }): number | null {
  return s.source === "live" && s.elapsedMin > 0 ? s.pauseMin / s.elapsedMin : null;
}

export function normaliseStints(stints: Stint[], subjects: Subject[]): NormalisedData {
  const subjectName = new Map(subjects.map(s => [s.id, s.name]));
  const seen = new Set<string>();
  const out: NormStint[] = [];
  const excluded: ExcludedRecord[] = [];
  const warnings: string[] = [];

  const exclude = (id: string, reason: ExclusionReason, detail = "") =>
    excluded.push({ id, reason, detail: detail || REASON_TEXT[reason] });

  for (const s of stints) {
    const id = typeof s?.id === "string" && s.id ? s.id : "(no id)";
    if (seen.has(id) && id !== "(no id)") {
      exclude(id, "duplicate-id");
      continue;
    }
    seen.add(id);

    const startMs = parseTimestamp(s.startedAt);
    if (startMs === null) {
      exclude(id, "invalid-start");
      continue;
    }
    const endMs = parseTimestamp(s.endedAt);
    if (endMs === null) {
      exclude(id, "invalid-end");
      continue;
    }
    if (endMs < startMs) {
      exclude(id, "end-before-start");
      continue;
    }
    if (typeof s.studyMinutes !== "number" || !Number.isFinite(s.studyMinutes)) {
      exclude(id, "invalid-study-minutes");
      continue;
    }
    if (s.studyMinutes <= 0) {
      exclude(id, "non-positive-study");
      continue;
    }
    const pit = s.pitStopMinutes === undefined || s.pitStopMinutes === null ? 0 : s.pitStopMinutes;
    if (typeof pit !== "number" || !Number.isFinite(pit) || pit < 0) {
      exclude(id, "invalid-pause-minutes");
      continue;
    }
    if (s.studyMinutes > MAX_PLAUSIBLE_ACTIVE_MIN) {
      exclude(id, "implausibly-long", `Active time is ${Math.round(s.studyMinutes / 60)} h, longer than the ${MAX_PLAUSIBLE_ACTIVE_MIN / 60} h plausibility limit`);
      continue;
    }

    const spanMin = (endMs - startMs) / 60000;
    if (spanMin + TIMESTAMP_SLACK_MIN < s.studyMinutes + pit) {
      warnings.push(`Stint ${id}: recorded ${Math.round(s.studyMinutes + pit)} min but its start/end span only ${Math.round(spanMin)} min.`);
    }

    const known = subjectName.has(s.subjectId);
    const plannedMin =
      s.source === "live" && typeof s.plannedMinutes === "number" && Number.isFinite(s.plannedMinutes) && s.plannedMinutes > 0
        ? s.plannedMinutes
        : null;

    out.push({
      id,
      sessionId: s.sessionId,
      subjectId: known ? s.subjectId : UNASSIGNED_SUBJECT_ID,
      subjectName: known ? subjectName.get(s.subjectId)! : UNASSIGNED_SUBJECT_NAME,
      taskId: s.taskId,
      mode: s.mode,
      source: s.source === "live" ? "live" : "retrospective",
      startMs,
      endMs,
      localDate: localDateKey(startMs),
      hour: hourOfDay(startMs),
      period: periodOfDay(hourOfDay(startMs)),
      activeMin: s.studyMinutes,
      pauseMin: pit,
      elapsedMin: s.studyMinutes + pit,
      plannedMin,
      focus: s.focus ? FOCUS_VALUE[s.focus] ?? null : null,
      difficulty: s.difficulty ? DIFFICULTY_VALUE[s.difficulty] ?? null : null,
      accomplishment: ratingOrNull(s.accomplishmentRating, 1, 4),
      notes: s.accomplishment,
      label: s.label,
      raw: s,
    });
  }

  out.sort((a, b) => a.startMs - b.startMs);
  return { stints: out, excluded, warnings };
}

export function normaliseAppData(data: Pick<AppData, "stints" | "subjects">): NormalisedData {
  return normaliseStints(data.stints, data.subjects);
}

export function describeExclusion(r: ExcludedRecord): string {
  return r.detail;
}
