import type { Subject } from "../types";
import type { NormStint } from "../engine/normalise";
import { localDateKey, enumerateDays, addDays } from "../engine/time";
import { mean, sum } from "../engine/stats";

// Thin read-only views over normalised stints. All maths lives in engine/. Every function here
// takes NormStint[] so local-date and validation rules are applied exactly once.

export interface SubjectStats {
  subjectId: string;
  subjectName: string;
  color: string;
  totalMinutes: number;
  stintCount: number;
  percentage: number;
  lastStudied?: string;
  isArchived: boolean;
}

export interface DailyStudyLog {
  date: string; // local YYYY-MM-DD
  displayDate: string;
  studyMinutes: number;
  pitMinutes: number;
  stintCount: number;
}

export interface TelemetrySummary {
  totalStudyMinutes: number;
  totalPitMinutes: number;
  totalStints: number;
  averageStintMinutes: number | null;
  longestStintMinutes: number | null;
  focusAverage: number | null; // 1-4 scale, null when unrated
  focusLabel: string;
  pitStopEfficiency: number | null; // % of elapsed time that was study
  hasEnoughData: boolean;
}

export function calculateTelemetrySummary(stints: NormStint[]): TelemetrySummary {
  if (stints.length === 0) {
    return {
      totalStudyMinutes: 0, totalPitMinutes: 0, totalStints: 0, averageStintMinutes: null,
      longestStintMinutes: null, focusAverage: null, focusLabel: "No data", pitStopEfficiency: null, hasEnoughData: false,
    };
  }
  const totalStudyMinutes = sum(stints.map(s => s.activeMin));
  const totalPitMinutes = sum(stints.map(s => s.pauseMin));
  const focus = mean(stints.filter(s => s.focus !== null).map(s => s.focus as number));
  // The study-share figure uses timed sessions only; past-logged pauses were not measured.
  const elapsed = sum(stints.filter(s => s.source === "live").map(s => s.elapsedMin));
  const liveStudy = sum(stints.filter(s => s.source === "live").map(s => s.activeMin));
  return {
    totalStudyMinutes,
    totalPitMinutes,
    totalStints: stints.length,
    averageStintMinutes: Math.round((totalStudyMinutes / stints.length) * 100) / 100,
    longestStintMinutes: Math.max(...stints.map(s => s.activeMin)),
    focusAverage: focus === null ? null : Math.round(((focus - 1) / 3) * 100),
    focusLabel: focus === null ? "Unrated" : focus >= 3.4 ? "Excellent" : focus >= 2.6 ? "Good" : focus >= 1.8 ? "Okay" : "Poor",
    pitStopEfficiency: elapsed > 0 ? Math.round((liveStudy / elapsed) * 100) : null,
    hasEnoughData: stints.length >= 2,
  };
}

export function calculateSubjectStats(stints: NormStint[], subjects: Subject[]): SubjectStats[] {
  const total = sum(stints.map(s => s.activeMin));
  const agg: Record<string, { minutes: number; count: number; last?: number }> = {};
  for (const s of stints) {
    const a = (agg[s.subjectId] ||= { minutes: 0, count: 0 });
    a.minutes += s.activeMin;
    a.count += 1;
    a.last = Math.max(a.last ?? 0, s.startMs);
  }
  const pct = (m: number) => (total > 0 ? Math.round((m / total) * 100) : 0);
  const known = subjects.map(subj => {
    const a = agg[subj.id] ?? { minutes: 0, count: 0 };
    return {
      subjectId: subj.id, subjectName: subj.name, color: subj.color || "#3b82f6",
      totalMinutes: a.minutes, stintCount: a.count, percentage: pct(a.minutes),
      lastStudied: a.last ? new Date(a.last).toISOString() : undefined, isArchived: Boolean(subj.archived),
    };
  });
  const unknown = Object.entries(agg)
    .filter(([id]) => !subjects.some(s => s.id === id))
    .map(([id, a]) => ({
      subjectId: id, subjectName: "Unassigned", color: "#6b7280", totalMinutes: a.minutes, stintCount: a.count,
      percentage: pct(a.minutes), lastStudied: a.last ? new Date(a.last).toISOString() : undefined, isArchived: true,
    }));
  return [...known, ...unknown].sort((a, b) => b.totalMinutes - a.totalMinutes);
}

export function getDailyStudyHistory(stints: NormStint[], days = 7, now: number = Date.now()): DailyStudyLog[] {
  const end = localDateKey(now);
  return enumerateDays(addDays(end, -(days - 1)), end).map(date => {
    const list = stints.filter(s => s.localDate === date);
    const [y, m, d] = date.split("-").map(Number);
    return {
      date,
      displayDate: new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" }),
      studyMinutes: sum(list.map(s => s.activeMin)),
      pitMinutes: sum(list.map(s => s.pauseMin)),
      stintCount: list.length,
    };
  });
}
