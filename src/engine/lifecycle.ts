import type { ActiveStint } from "../types";

/**
 * The single implementation of live-session timing. State is stored as timestamps
 * (startedAt, pitStartedAt, accumulatedPitMs), never as a ticking counter, so the numbers
 * survive refreshes, tab throttling and app restarts.
 */

export interface ActiveStintTimes {
  totalElapsedMs: number;
  elapsedStudyMs: number;
  elapsedPitMs: number;
  isInPit: boolean;
  remainingStudyMs: number;
  targetMs: number;
}

export const DEFAULT_PLANNED_MIN = 45;

export function calculateActiveStintTimes(active?: ActiveStint | null, now: number = Date.now()): ActiveStintTimes {
  if (!active || !active.startedAt) {
    return { totalElapsedMs: 0, elapsedStudyMs: 0, elapsedPitMs: 0, isInPit: false, remainingStudyMs: 0, targetMs: 0 };
  }
  const parsedStart = new Date(active.startedAt).getTime();
  const start = Number.isFinite(parsedStart) ? Math.min(parsedStart, now) : now;
  const totalElapsedMs = Math.max(0, now - start);

  let openPitMs = 0;
  if (active.pitStartedAt) {
    const p = new Date(active.pitStartedAt).getTime();
    if (Number.isFinite(p)) openPitMs = Math.max(0, now - Math.max(p, start));
  }
  // A pause can never be longer than the stint itself.
  const elapsedPitMs = Math.min(totalElapsedMs, Math.max(0, active.accumulatedPitMs || 0) + openPitMs);
  const elapsedStudyMs = Math.max(0, totalElapsedMs - elapsedPitMs);
  const targetMs = (active.plannedMinutes || DEFAULT_PLANNED_MIN) * 60_000;

  return {
    totalElapsedMs,
    elapsedStudyMs,
    elapsedPitMs,
    isInPit: Boolean(active.pitStartedAt),
    remainingStudyMs: Math.max(0, targetMs - elapsedStudyMs),
    targetMs,
  };
}

export function formatTimerDigits(ms: number): { hours: number; minutes: number; seconds: number } {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export type LifecycleError = "already-paused" | "not-paused";

export type TransitionResult =
  | { ok: true; stint: ActiveStint }
  | { ok: false; error: LifecycleError; stint: ActiveStint };

/** Start a pit stop. Illegal if already in one (so a double click cannot reset the pause start). */
export function pauseStint(active: ActiveStint, now: number = Date.now()): TransitionResult {
  if (active.pitStartedAt) return { ok: false, error: "already-paused", stint: active };
  return { ok: true, stint: { ...active, pitStartedAt: new Date(now).toISOString() } };
}

/** End a pit stop and bank its duration. Illegal if not paused. */
export function resumeStint(active: ActiveStint, now: number = Date.now()): TransitionResult {
  if (!active.pitStartedAt) return { ok: false, error: "not-paused", stint: active };
  const p = new Date(active.pitStartedAt).getTime();
  const banked = Number.isFinite(p) ? Math.max(0, now - p) : 0;
  return {
    ok: true,
    stint: { ...active, pitStartedAt: undefined, accumulatedPitMs: Math.max(0, active.accumulatedPitMs || 0) + banked },
  };
}

export interface FinalTimes {
  studyMinutes: number;
  pitStopMinutes: number;
  endedAt: string;
}

/** Final numbers for a completed stint. A stint that ran for under a minute is recorded as 1 minute. */
/** Milliseconds to minutes, rounded to the nearest second (4 decimal places of a minute). */
export function toMinutes(ms: number): number {
  return Math.round(Math.max(0, ms) / 1000) / 60;
}

export function finalizeStint(active: ActiveStint, now: number = Date.now()): FinalTimes {
  const t = calculateActiveStintTimes(active, now);
  // Keep the exact elapsed time (to the second), not whole minutes.
  return {
    studyMinutes: toMinutes(t.elapsedStudyMs),
    pitStopMinutes: toMinutes(t.elapsedPitMs),
    endedAt: new Date(now).toISOString(),
  };
}
