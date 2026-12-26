import type { DayPeriod, Experiment, ExperimentOutcomeId, ObservationFilter, TelemetryEvent, Task } from "../types";
import type { NormStint } from "./normalise";
import { pauseShare } from "./normalise";
import type { DatePeriod } from "./time";
import { addDays, diffDays, enumerateDays, lastNDays, localDateKey, monthKey, weekStartKey, isDateKey } from "./time";
import {
  cliffsDelta, cliffsLabel, correlationStrength, groupBy, iqr, mad, mean, median, normalisedEntropy,
  pearson, percentChange, reliabilityForN, robustZ, spearman, stdev, sum, totalVariation, type Correlation, type Reliability,
} from "./stats";

const inPeriod = (s: NormStint, p: DatePeriod) => s.localDate >= p.start && s.localDate <= p.end;

export interface PeriodSummary {
  sessions: number;
  activeMin: number;
  pauseMin: number;
  avgSessionMin: number | null;
  activeDays: number;
  sessionsPerWeek: number | null;
  focus: number | null;
  accomplishment: number | null;
  difficulty: number | null;
  /** median(active / planned) for live sessions with a plan; null when none */
  planAdherence: number | null;
  pauseRatio: number | null;
}

export function summarisePeriod(stints: NormStint[], p: DatePeriod): PeriodSummary {
  const xs = stints.filter(s => inPeriod(s, p));
  const days = diffDays(p.start, p.end) + 1;
  const activeMin = sum(xs.map(s => s.activeMin));
  const pauseMin = sum(xs.map(s => s.pauseMin));
  const live = xs.filter(s => s.source === "live");
  const liveElapsed = sum(live.map(s => s.elapsedMin));
  const elapsed = sum(xs.map(s => s.elapsedMin));
  const focus = xs.filter(s => s.focus !== null).map(s => s.focus as number);
  const acc = xs.filter(s => s.accomplishment !== null).map(s => s.accomplishment as number);
  const diff = xs.filter(s => s.difficulty !== null).map(s => s.difficulty as number);
  const adherence = xs.filter(s => s.plannedMin !== null).map(s => s.activeMin / (s.plannedMin as number));
  return {
    sessions: xs.length,
    activeMin,
    pauseMin,
    avgSessionMin: xs.length ? activeMin / xs.length : null,
    activeDays: new Set(xs.map(s => s.localDate)).size,
    sessionsPerWeek: days > 0 ? (xs.length / days) * 7 : null,
    focus: mean(focus),
    accomplishment: mean(acc),
    difficulty: mean(diff),
    planAdherence: median(adherence),
    pauseRatio: liveElapsed > 0 ? sum(live.map(s => s.pauseMin)) / liveElapsed : null,
  };
}

/* ------------------------------------------------------------------ 4.2 Session DNA */

export interface TimelineSegment {
  kind: "active" | "pause";
  startMs: number;
  endMs: number;
}

export interface SessionDNA {
  stint: NormStint;
  activeMin: number;
  pauseMin: number;
  plannedMin: number | null;
  /** actual active minus planned; null when no plan */
  planDeltaMin: number | null;
  timeline: TimelineSegment[] | null;
  pauseCount: number | null;
  similar: { sessions: number; medianActiveMin: number | null; percentile: number | null; reliability: Reliability };
}

/** Builds the timeline from STINT_* events for this session. Null when no events were recorded (old data). */
export function buildTimeline(events: TelemetryEvent[], sessionId: string): TimelineSegment[] | null {
  const ev = events
    .filter(e => e.entityId === sessionId && ["STINT_STARTED", "STINT_PAUSED", "STINT_RESUMED", "STINT_COMPLETED", "STINT_CANCELLED"].includes(e.type))
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  if (!ev.length || ev[0].type !== "STINT_STARTED") return null;
  const segs: TimelineSegment[] = [];
  let cursor = Date.parse(ev[0].timestamp);
  let mode: "active" | "pause" = "active";
  for (const e of ev.slice(1)) {
    const t = Date.parse(e.timestamp);
    if (!Number.isFinite(t) || t < cursor) return null; // out of order: refuse rather than guess
    if (e.type === "STINT_PAUSED" && mode === "active") { segs.push({ kind: "active", startMs: cursor, endMs: t }); cursor = t; mode = "pause"; }
    else if (e.type === "STINT_RESUMED" && mode === "pause") { segs.push({ kind: "pause", startMs: cursor, endMs: t }); cursor = t; mode = "active"; }
    else if (e.type === "STINT_COMPLETED" || e.type === "STINT_CANCELLED") { segs.push({ kind: mode, startMs: cursor, endMs: t }); cursor = t; }
  }
  return segs;
}

export function sessionDNA(target: NormStint, all: NormStint[], events: TelemetryEvent[]): SessionDNA {
  const others = all.filter(s => s.id !== target.id && s.subjectId === target.subjectId);
  const sameMode = others.filter(s => s.mode === target.mode);
  const pool = sameMode.length >= 3 ? sameMode : others;
  const poolActive = pool.map(s => s.activeMin);
  const med = median(poolActive);
  const pct = pool.length >= 3 ? (poolActive.filter(v => v < target.activeMin).length / poolActive.length) * 100 : null;
  const timeline = target.sessionId ? buildTimeline(events, target.sessionId) : null;
  return {
    stint: target,
    activeMin: target.activeMin,
    pauseMin: target.pauseMin,
    plannedMin: target.plannedMin,
    planDeltaMin: target.plannedMin !== null ? target.activeMin - target.plannedMin : null,
    timeline,
    pauseCount: timeline ? timeline.filter(s => s.kind === "pause").length : null,
    similar: {
      sessions: pool.length,
      medianActiveMin: med,
      percentile: pct,
      reliability: reliabilityForN(pool.length),
    },
  };
}

/* ------------------------------------------------------------------ 4.4 Before / After */

export interface Comparison {
  metric: string;
  label: string;
  a: number | null;
  b: number | null;
  diff: number | null;
  pct: number | null;
  /** "higher" | "lower" | "neutral": the direction in which the metric is considered better, if any */
  betterWhen: "higher" | "lower" | "neutral";
  /** Only set when direction is defined AND both sides have data. */
  verdict: "improved" | "declined" | "no-change" | "not-comparable" | "neutral";
}

const COMPARE_SPEC: { key: keyof PeriodSummary; label: string; betterWhen: Comparison["betterWhen"] }[] = [
  { key: "activeMin", label: "Active study time (min)", betterWhen: "neutral" },
  { key: "sessions", label: "Sessions", betterWhen: "neutral" },
  { key: "avgSessionMin", label: "Average session (min)", betterWhen: "neutral" },
  { key: "activeDays", label: "Active days", betterWhen: "higher" },
  { key: "focus", label: "Focus (1–4)", betterWhen: "higher" },
  { key: "accomplishment", label: "Accomplishment (1–4)", betterWhen: "higher" },
  { key: "difficulty", label: "Difficulty (1–3)", betterWhen: "neutral" },
  { key: "planAdherence", label: "Plan adherence (median ratio)", betterWhen: "higher" },
  { key: "pauseRatio", label: "Pause ratio", betterWhen: "lower" },
];

export function beforeAfter(stints: NormStint[], a: DatePeriod, b: DatePeriod): { a: PeriodSummary; b: PeriodSummary; rows: Comparison[] } {
  const sa = summarisePeriod(stints, a);
  const sb = summarisePeriod(stints, b);
  const rows = COMPARE_SPEC.map(spec => {
    const av = sa[spec.key];
    const bv = sb[spec.key];
    const av2 = typeof av === "number" ? av : null;
    const bv2 = typeof bv === "number" ? bv : null;
    const diff = av2 !== null && bv2 !== null ? bv2 - av2 : null;
    let verdict: Comparison["verdict"] = "not-comparable";
    if (diff !== null) {
      if (spec.betterWhen === "neutral") verdict = "neutral";
      else if (Math.abs(diff) < 1e-9) verdict = "no-change";
      else verdict = (diff > 0) === (spec.betterWhen === "higher") ? "improved" : "declined";
    }
    return { metric: String(spec.key), label: spec.label, a: av2, b: bv2, diff, pct: percentChange(av2, bv2), betterWhen: spec.betterWhen, verdict };
  });
  return { a: sa, b: sb, rows };
}

/* ------------------------------------------------------------------ 4.1 Study Fingerprint */

export interface Fingerprint {
  period: DatePeriod;
  sampleSize: number;
  /** fraction of days in the period that have at least one stint */
  dataCoverage: number | null;
  reliability: Reliability;
  medianSessionMin: number | null;
  dominantPeriod: { period: DayPeriod; share: number } | null;
  periodShares: Record<DayPeriod, number> | null;
  subjectEntropy: number | null;
  sessionsPerWeek: number | null;
  medianPauseRatio: number | null;
  focus: number | null;
  difficulty: number | null;
  /** Monthly history so the fingerprint can be seen changing over time. */
  history: { month: string; sessions: number; medianSessionMin: number | null }[];
}

export function fingerprint(stints: NormStint[], p: DatePeriod): Fingerprint {
  const xs = stints.filter(s => inPeriod(s, p));
  const days = diffDays(p.start, p.end) + 1;
  const activeDays = new Set(xs.map(s => s.localDate)).size;
  const byPeriod = groupBy(xs, s => s.period);
  const periods: DayPeriod[] = ["morning", "afternoon", "evening", "night"];
  const shares = xs.length
    ? (Object.fromEntries(periods.map(pd => [pd, (byPeriod[pd]?.length ?? 0) / xs.length])) as Record<DayPeriod, number>)
    : null;
  const dominant = shares ? periods.map(pd => ({ period: pd, share: shares[pd] })).sort((a, b) => b.share - a.share)[0] : null;
  const subjectMin = Object.values(groupBy(xs, s => s.subjectId)).map(l => sum(l.map(s => s.activeMin)));
  const byMonth = groupBy(xs, s => monthKey(s.localDate));
  const history = Object.keys(byMonth).sort().map(m => ({
    month: m,
    sessions: byMonth[m].length,
    medianSessionMin: median(byMonth[m].map(s => s.activeMin)),
  }));
  const pauses = xs.map(pauseShare).filter((v): v is number => v !== null);
  return {
    period: p,
    sampleSize: xs.length,
    dataCoverage: days > 0 ? activeDays / days : null,
    reliability: reliabilityForN(xs.length),
    medianSessionMin: median(xs.map(s => s.activeMin)),
    dominantPeriod: xs.length ? dominant : null,
    periodShares: shares,
    subjectEntropy: normalisedEntropy(subjectMin, new Set(xs.map(s => s.subjectId)).size),
    sessionsPerWeek: days > 0 && xs.length ? (xs.length / days) * 7 : null,
    medianPauseRatio: median(pauses),
    focus: mean(xs.filter(s => s.focus !== null).map(s => s.focus as number)),
    difficulty: mean(xs.filter(s => s.difficulty !== null).map(s => s.difficulty as number)),
    history,
  };
}

/* ------------------------------------------------------------------ 4.6 Time Leakage */

export interface TimeLeakage {
  period: DatePeriod;
  plannedSessions: number;
  plannedMin: number;
  activeOnPlannedMin: number;
  /** (active − planned) / planned over planned sessions. null if no plan. */
  gapPct: number | null;
  pausedMin: number;
  cancelledSessions: number | null;
  incompleteTasksDue: number;
  statement: string | null;
}

export function timeLeakage(stints: NormStint[], events: TelemetryEvent[], tasks: Task[], p: DatePeriod): TimeLeakage {
  const xs = stints.filter(s => inPeriod(s, p));
  const planned = xs.filter(s => s.plannedMin !== null);
  const plannedMin = sum(planned.map(s => s.plannedMin as number));
  const activeOnPlanned = sum(planned.map(s => s.activeMin));
  const gapPct = plannedMin > 0 ? ((activeOnPlanned - plannedMin) / plannedMin) * 100 : null;
  const cancelled = events.filter(e => e.type === "STINT_CANCELLED" && localDateKey(Date.parse(e.timestamp)) >= p.start && localDateKey(Date.parse(e.timestamp)) <= p.end).length;
  const hasEventHistory = events.some(e => e.type === "STINT_CANCELLED") || events.some(e => e.type === "STINT_PAUSED");
  const due = tasks.filter(t => t.status !== "done" && t.dueDate && isDateKey(t.dueDate.slice(0, 10)) && t.dueDate.slice(0, 10) >= p.start && t.dueDate.slice(0, 10) <= p.end).length;
  const statement =
    gapPct !== null && planned.length >= 3
      ? gapPct < 0
        ? `Across ${planned.length} planned sessions, active study time was ${Math.abs(Math.round(gapPct))}% lower than planned.`
        : `Across ${planned.length} planned sessions, active study time was ${Math.round(gapPct)}% higher than planned.`
      : null;
  return {
    period: p,
    plannedSessions: planned.length,
    plannedMin,
    activeOnPlannedMin: activeOnPlanned,
    gapPct,
    pausedMin: sum(xs.map(s => s.pauseMin)),
    cancelledSessions: hasEventHistory || cancelled > 0 ? cancelled : null,
    incompleteTasksDue: due,
    statement,
  };
}

/* ------------------------------------------------------------------ 4.3 Study Relationships */

export interface Relationship {
  id: string;
  question: string;
  method: string;
  n: number;
  reliability: Reliability;
  correlation: Correlation | null;
  strength: ReturnType<typeof correlationStrength> | null;
  groups?: { label: string; n: number; median: number | null }[];
  effect?: { delta: number; label: ReturnType<typeof cliffsLabel> } | null;
  note: string;
}

export function relationships(stints: NormStint[]): Relationship[] {
  const live = stints.filter(s => s.focus !== null || s.accomplishment !== null);
  const out: Relationship[] = [];

  const dur = spearman(stints.map(s => s.activeMin), stints.map(s => s.accomplishment));
  out.push({
    id: "duration-vs-accomplishment",
    question: "Do longer sessions coincide with higher accomplishment?",
    method: "Spearman rank correlation",
    n: dur?.n ?? 0,
    reliability: reliabilityForN(dur?.n ?? 0),
    correlation: dur,
    strength: dur ? correlationStrength(dur.r) : null,
    note: "Correlation only. Longer sessions may simply be on easier material; this does not show that duration causes accomplishment.",
  });

  const pr = spearman(stints.map(pauseShare), stints.map(s => s.activeMin));
  out.push({
    id: "pause-ratio-vs-active",
    question: "Are sessions with more pauses shorter in active time?",
    method: "Spearman rank correlation",
    n: pr?.n ?? 0,
    reliability: reliabilityForN(pr?.n ?? 0),
    correlation: pr,
    strength: pr ? correlationStrength(pr.r) : null,
    note: "Correlation only. Pauses may be taken because a session is already tiring, not the other way round.",
  });

  const pf = pearson(stints.map(s => s.elapsedMin), stints.map(s => s.focus));
  out.push({
    id: "elapsed-vs-focus",
    question: "Does focus change with session length?",
    method: "Pearson correlation",
    n: pf?.n ?? 0,
    reliability: reliabilityForN(pf?.n ?? 0),
    correlation: pf,
    strength: pf ? correlationStrength(pf.r) : null,
    note: "Pearson assumes a roughly linear relationship; focus is a 1–4 rating, so treat this as indicative.",
  });

  const timeGroups = groupBy(live.filter(s => s.focus !== null && (s.period === "morning" || s.period === "evening")), s => s.period);
  const m = (timeGroups.morning ?? []).map(s => s.focus as number);
  const e = (timeGroups.evening ?? []).map(s => s.focus as number);
  const effect = m.length >= 3 && e.length >= 3 ? cliffsDelta(m, e) : null;
  out.push({
    id: "morning-vs-evening-focus",
    question: "Is focus different in morning and evening sessions?",
    method: "Group medians and Cliff's delta",
    n: m.length + e.length,
    reliability: reliabilityForN(Math.min(m.length, e.length) * 2),
    correlation: null,
    strength: null,
    groups: [
      { label: "morning", n: m.length, median: median(m) },
      { label: "evening", n: e.length, median: median(e) },
    ],
    effect: effect === null ? null : { delta: effect, label: cliffsLabel(effect) },
    note: "Needs at least 3 rated sessions in each group. Morning and evening sessions may also differ in subject and difficulty.",
  });

  const bySubj = groupBy(stints, s => s.subjectId);
  const subjGroups = Object.entries(bySubj).map(([, l]) => ({ label: l[0].subjectName, n: l.length, median: median(l.map(s => s.activeMin)) }));
  out.push({
    id: "subject-session-length",
    question: "Do some subjects have longer sessions?",
    method: "Group medians",
    n: stints.length,
    reliability: reliabilityForN(Math.min(...subjGroups.map(g => g.n), 99)),
    correlation: null,
    strength: null,
    groups: subjGroups,
    effect: null,
    note: "Medians per subject. Groups with fewer than 3 sessions should not be interpreted.",
  });

  return out;
}

/* ------------------------------------------------------------------ 4.7 Anomaly Detection */

export interface Anomaly {
  kind: "session-length" | "daily-frequency";
  date: string;
  value: number;
  baselineMedian: number;
  robustZ: number | null;
  reason: string;
}

export interface AnomalyReport {
  historyDays: number;
  enoughHistory: boolean;
  anomalies: Anomaly[];
  message: string;
}

const MIN_HISTORY_DAYS = 14;
const Z_THRESHOLD = 3.5;

export function detectAnomalies(stints: NormStint[], now: number = Date.now()): AnomalyReport {
  if (stints.length === 0) return { historyDays: 0, enoughHistory: false, anomalies: [], message: "No recorded stints yet." };
  const today = localDateKey(now);
  const historyDays = diffDays(stints[0].localDate, today) + 1;
  if (historyDays < MIN_HISTORY_DAYS) {
    return { historyDays, enoughHistory: false, anomalies: [], message: `Needs ${MIN_HISTORY_DAYS} days of history before anomalies are flagged (currently ${historyDays}).` };
  }

  const anomalies: Anomaly[] = [];
  const lengths = stints.map(s => s.activeMin);
  const medLen = median(lengths);
  const madLen = mad(lengths);
  if (medLen !== null && madLen !== null && madLen > 0) {
    for (const s of stints) {
      const z = robustZ(s.activeMin, medLen, madLen);
      if (z !== null && Math.abs(z) >= Z_THRESHOLD) {
        anomalies.push({
          kind: "session-length",
          date: s.localDate,
          value: s.activeMin,
          baselineMedian: medLen,
          robustZ: Math.round(z * 100) / 100,
          reason: `${s.activeMin} min is ${s.activeMin > medLen ? "above" : "below"} your median of ${Math.round(medLen)} min (modified z = ${z.toFixed(1)}, threshold ±${Z_THRESHOLD}).`,
        });
      }
    }
  }

  // Daily session frequency: last 7 days vs a 28-day baseline before them.
  const counts: Record<string, number> = {};
  for (const s of stints) counts[s.localDate] = (counts[s.localDate] ?? 0) + 1;
  const daily = enumerateDays(stints[0].localDate, today).map(d => counts[d] ?? 0);
  const last7 = daily.slice(-7);
  const base = daily.slice(-35, -7);
  const baseMed = median(base);
  const baseMad = mad(base);
  if (base.length >= 14 && baseMed !== null && baseMad !== null && baseMad > 0) {
    const weekAvg = mean(last7);
    const z = weekAvg === null ? null : robustZ(weekAvg, baseMed, baseMad);
    if (z !== null && Math.abs(z) >= Z_THRESHOLD) {
      anomalies.push({
        kind: "daily-frequency",
        date: today,
        value: Math.round((weekAvg as number) * 100) / 100,
        baselineMedian: baseMed,
        robustZ: Math.round(z * 100) / 100,
        reason: `Average sessions per day over the last 7 days is ${(weekAvg as number).toFixed(1)}, compared with a typical ${baseMed} per day.`,
      });
    }
  }

  return { historyDays, enoughHistory: true, anomalies, message: anomalies.length ? "Flagged observations are worth a look, not automatically problems." : "Nothing unusual in your recent pattern." };
}

/* ------------------------------------------------------------------ 4.8 Study Journey */

export interface JourneyBucket {
  key: string;
  label: string;
  activeMin: number;
  sessions: number;
  avgSessionMin: number | null;
  subjectMinutes: Record<string, number>;
  focus: number | null;
}

export function journey(stints: NormStint[], p: DatePeriod, granularity: "day" | "week" | "month"): JourneyBucket[] {
  const xs = stints.filter(s => inPeriod(s, p));
  const keyOf = (s: NormStint) => granularity === "day" ? s.localDate : granularity === "week" ? weekStartKey(s.localDate) : monthKey(s.localDate);
  const groups = groupBy(xs, keyOf);
  const keys = granularity === "day"
    ? enumerateDays(p.start, p.end)
    : [...new Set(enumerateDays(p.start, p.end).map(d => granularity === "week" ? weekStartKey(d) : monthKey(d)))];
  return keys.map(k => {
    const list = groups[k] ?? [];
    const subjectMinutes: Record<string, number> = {};
    for (const s of list) subjectMinutes[s.subjectName] = (subjectMinutes[s.subjectName] ?? 0) + s.activeMin;
    const activeMin = sum(list.map(s => s.activeMin));
    const focus = mean(list.filter(s => s.focus !== null).map(s => s.focus as number));
    return {
      key: k,
      label: k,
      activeMin,
      sessions: list.length,
      avgSessionMin: list.length ? activeMin / list.length : null,
      subjectMinutes,
      focus,
    };
  });
}

/* ------------------------------------------------------------------ 4.5 Personal Experiments */

export function periodMatches(s: NormStint, f: ObservationFilter, p: DatePeriod): boolean {
  if (!(s.localDate >= p.start && s.localDate <= p.end)) return false;
  if (f.subjectId && s.subjectId !== f.subjectId) return false;
  if (f.minActiveMin !== undefined && s.activeMin < f.minActiveMin) return false;
  if (f.maxActiveMin !== undefined && s.activeMin > f.maxActiveMin) return false;
  if (f.periods && f.periods.length && !f.periods.includes(s.period)) return false;
  if (f.modes && f.modes.length && !f.modes.includes(s.mode)) return false;
  // Breaks are only known for timed sessions.
  if (f.breaks && s.source !== "live") return false;
  if (f.breaks === "none" && s.pauseMin > 0) return false;
  if (f.breaks === "some" && s.pauseMin === 0) return false;
  return true;
}

export const EXPERIMENT_OUTCOME_LABEL: Record<ExperimentOutcomeId, string> = {
  focus_mean: "Focus (1–4)",
  accomplishment_mean: "Accomplishment (1–4)",
  avg_session_min: "Average active session (min)",
  planning_accuracy: "Plan adherence (median ratio)",
  pause_ratio: "Pause ratio",
};

function outcomeValues(xs: NormStint[], o: ExperimentOutcomeId): number[] {
  switch (o) {
    case "focus_mean": return xs.filter(s => s.focus !== null).map(s => s.focus as number);
    case "accomplishment_mean": return xs.filter(s => s.accomplishment !== null).map(s => s.accomplishment as number);
    case "avg_session_min": return xs.map(s => s.activeMin);
    case "planning_accuracy": return xs.filter(s => s.plannedMin !== null).map(s => s.activeMin / (s.plannedMin as number));
    case "pause_ratio": return xs.map(pauseShare).filter((v): v is number => v !== null);
  }
}

export function computeExperiment(exp: Experiment, stints: NormStint[]): NonNullable<Experiment["result"]> {
  const base = stints.filter(s => periodMatches(s, exp.baselineFilter, { start: exp.baselineStart, end: exp.baselineEnd }));
  const trial = stints.filter(s => periodMatches(s, exp.trialFilter, { start: exp.trialStart, end: exp.trialEnd }));
  const limitations: string[] = [
    "Uncontrolled personal experiment: periods differ in more than the variable under test (exams, mood, material).",
    "Observed differences are associations within your own records, not proof of cause.",
  ];
  const outcomes = exp.outcomes.map(o => {
    const a = outcomeValues(base, o);
    const b = outcomeValues(trial, o);
    const delta = a.length && b.length ? cliffsDelta(a, b) : null;
    const baseline = median(a);
    const trialMed = median(b);
    const reliable = a.length >= 10 && b.length >= 10;
    return {
      outcome: o,
      baseline,
      trial: trialMed,
      difference: baseline !== null && trialMed !== null ? trialMed - baseline : null,
      nBaseline: a.length,
      nTrial: b.length,
      cliffsDelta: delta,
      effectLabel: delta === null ? null : cliffsLabel(delta),
      reliable,
    };
  });
  const enough = outcomes.some(o => o.reliable);
  const headline = !base.length || !trial.length
    ? "One of the two periods has no matching sessions yet."
    : enough
      ? "Medians and effect sizes are shown below; interpret them as observations, not conclusions."
      : "Too few sessions in one or both periods (need 10 each) to report a reliable comparison.";
  return {
    computedAt: new Date().toISOString(),
    outcomes,
    baseline: { sessionCount: base.length, sessionIds: base.map(s => s.id), values: {} },
    trial: { sessionCount: trial.length, sessionIds: trial.map(s => s.id), values: {} },
    limitations,
    headline,
  };
}

export function experimentPeriodsValid(exp: Pick<Experiment, "baselineStart" | "baselineEnd" | "trialStart" | "trialEnd">): string | null {
  for (const [k, v] of Object.entries({ baselineStart: exp.baselineStart, baselineEnd: exp.baselineEnd, trialStart: exp.trialStart, trialEnd: exp.trialEnd })) {
    if (!isDateKey(v)) return `${k} is not a valid date.`;
  }
  if (exp.baselineStart > exp.baselineEnd) return "Baseline ends before it starts.";
  if (exp.trialStart > exp.trialEnd) return "Trial ends before it starts.";
  if (!(exp.baselineEnd < exp.trialStart || exp.trialEnd < exp.baselineStart)) return "Baseline and trial periods overlap.";
  return null;
}

export { lastNDays, addDays };
