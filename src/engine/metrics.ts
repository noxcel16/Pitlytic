import type { NormStint } from "./normalise";
import { lastNDays, todayKey, diffDays, localDateKey, parseTimestamp } from "./time";
import { mean, median, normalisedEntropy, groupBy, sum } from "./stats";

/** Central metric registry. Every number shown in the UI names one of these ids. */
export interface MetricDef {
  id: string;
  name: string;
  description: string;
  formula: string;
  unit: string;
  range: string;
  minData: string;
  limitations: string;
}

export const METRICS = {
  consistency: {
    id: "consistency",
    name: "Consistency",
    description: "How many of the last 14 local days contained at least one recorded stint.",
    formula: "score = active_days_in_last_14 / 14 × 100",
    unit: "%",
    range: "0–100",
    minData: "At least 7 days between first recorded stint and today.",
    limitations: "Counts days, not hours. A single 5-minute stint makes a day count.",
  },
  focus: {
    id: "focus",
    name: "Focus",
    description: "Average self-rated focus across stints in the last 30 days.",
    formula: "score = (mean(focus 1–4) − 1) / 3 × 100",
    unit: "%",
    range: "0–100",
    minData: "At least 3 stints with a focus rating in the last 30 days.",
    limitations: "Self-reported and subjective. Stints without a rating are excluded, not counted as zero.",
  },
  planning: {
    id: "planning",
    name: "Planning accuracy",
    description: "Share of planned live sessions where active study reached at least 80% of the plan.",
    formula: "score = count(active ≥ 0.8 × planned) / count(planned) × 100",
    unit: "%",
    range: "0–100",
    minData: "At least 3 live sessions with a planned duration.",
    limitations: "Retrospective entries are excluded because their 'plan' is copied from actual time.",
  },
  accomplishment: {
    id: "accomplishment",
    name: "Accomplishment",
    description: "Average self-rated accomplishment (how much of the session goal was met) over the last 60 days.",
    formula: "score = (mean(rating 1–4) − 1) / 3 × 100",
    unit: "%",
    range: "0–100",
    minData: "At least 3 stints with an accomplishment rating in the last 60 days.",
    limitations: "Self-reported. Stints without a rating are excluded.",
  },
  balance: {
    id: "balance",
    name: "Study balance",
    description: "How evenly active study time is spread across subjects in the last 30 days.",
    formula: "score = normalised Shannon entropy of subject minutes × 100 (0 = one subject, 100 = perfectly even)",
    unit: "%",
    range: "0–100",
    minData: "At least 5 stints across at least 2 subjects in the last 30 days.",
    limitations: "High balance is not automatically good: an exam may require focusing on one subject.",
  },
  activeMinutes: {
    id: "activeMinutes",
    name: "Active study time",
    description: "Minutes the stint timer was running, excluding pit stops.",
    formula: "sum(activeMin)",
    unit: "min",
    range: "≥ 0",
    minData: "One stint.",
    limitations: "Self-timed. Depends on the user pressing start and pause honestly.",
  },
  pauseRatio: {
    id: "pauseRatio",
    name: "Pause ratio",
    description: "Share of elapsed session time spent in pit stops.",
    formula: "sum(pauseMin) / sum(elapsedMin), timed sessions only",
    unit: "ratio",
    range: "0–1",
    minData: "One stint with elapsed time.",
    limitations: "Past-logged sessions are left out, because their pauses were not timed.",
  },
} satisfies Record<string, MetricDef>;

export type AxisId = "consistency" | "focus" | "planning" | "accomplishment" | "balance";

export interface AxisValue {
  id: AxisId;
  label: string;
  /** null = not enough data. Never drawn as 0. */
  score: number | null;
  raw: number | null;
  unit: string;
  n: number;
  reason: string | null;
}

const WINDOW = { consistency: 14, focus: 30, accomplishment: 60, balance: 30 } as const;

export function fiveAxes(stints: NormStint[], now: number = Date.now()): AxisValue[] {
  const today = todayKey(now);
  const inDays = (s: NormStint, n: number) => diffDays(s.localDate, today) < n && diffDays(s.localDate, today) >= 0;

  // Consistency
  const first = stints.length ? stints[0].localDate : null;
  const historyDays = first ? diffDays(first, today) + 1 : 0;
  const activeDays = new Set(stints.filter(s => inDays(s, WINDOW.consistency)).map(s => s.localDate)).size;
  const consistency: AxisValue = {
    id: "consistency",
    label: METRICS.consistency.name,
    score: historyDays >= 7 ? Math.round((activeDays / WINDOW.consistency) * 100) : null,
    raw: activeDays,
    unit: "days / 14",
    n: stints.filter(s => inDays(s, WINDOW.consistency)).length,
    reason: historyDays >= 7 ? null : "Needs at least 7 days of history",
  };

  // Focus
  const focusVals = stints.filter(s => inDays(s, WINDOW.focus) && s.focus !== null).map(s => s.focus as number);
  const fMean = focusVals.length >= 3 ? mean(focusVals) : null;
  const focus: AxisValue = {
    id: "focus",
    label: METRICS.focus.name,
    score: fMean === null ? null : Math.round(((fMean - 1) / 3) * 100),
    raw: fMean === null ? null : Math.round(fMean * 100) / 100,
    unit: "mean 1–4",
    n: focusVals.length,
    reason: fMean === null ? "Rate at least 3 stints for focus" : null,
  };

  // Planning accuracy
  const planned = stints.filter(s => s.plannedMin !== null);
  const onPlan = planned.filter(s => s.activeMin >= 0.8 * (s.plannedMin as number)).length;
  const planning: AxisValue = {
    id: "planning",
    label: METRICS.planning.name,
    score: planned.length >= 3 ? Math.round((onPlan / planned.length) * 100) : null,
    raw: planned.length >= 3 ? onPlan : null,
    unit: `of ${planned.length} sessions`,
    n: planned.length,
    reason: planned.length >= 3 ? null : "Needs at least 3 live sessions with a plan",
  };

  // Accomplishment
  const accVals = stints.filter(s => inDays(s, WINDOW.accomplishment) && s.accomplishment !== null).map(s => s.accomplishment as number);
  const aMean = accVals.length >= 3 ? mean(accVals) : null;
  const accomplishment: AxisValue = {
    id: "accomplishment",
    label: METRICS.accomplishment.name,
    score: aMean === null ? null : Math.round(((aMean - 1) / 3) * 100),
    raw: aMean === null ? null : Math.round(aMean * 100) / 100,
    unit: "mean 1–4",
    n: accVals.length,
    reason: aMean === null ? "Rate accomplishment in at least 3 stints" : null,
  };

  // Balance
  const recent = stints.filter(s => inDays(s, WINDOW.balance));
  const bySubject = groupBy(recent, s => s.subjectId);
  const minutes = Object.values(bySubject).map(list => sum(list.map(s => s.activeMin)));
  const ent = minutes.length >= 2 && recent.length >= 5 ? normalisedEntropy(minutes, minutes.length) : null;
  const balance: AxisValue = {
    id: "balance",
    label: METRICS.balance.name,
    score: ent === null ? null : Math.round(ent * 100),
    raw: ent === null ? null : Math.round(ent * 1000) / 1000,
    unit: "entropy 0–1",
    n: recent.length,
    reason: ent === null ? "Needs 5+ stints across 2+ subjects in 30 days" : null,
  };

  return [consistency, focus, planning, accomplishment, balance];
}
