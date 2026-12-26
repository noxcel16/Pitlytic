import type { ActiveStint } from "../types";
import { calculateActiveStintTimes } from "./lifecycle";

/**
 * Countdown rules for the timed session modes. Pure functions over timestamps, so they
 * stay correct when the tab is throttled or the page reloads.
 */

export const POMODORO_WORK_MS = 25 * 60_000;
export const POMODORO_BREAK_MS = 5 * 60_000;

/** Work and break lengths for a pomodoro stint, falling back to 25 and 5 minutes. */
export function pomodoroDurations(active: ActiveStint): { workMs: number; breakMs: number } {
  const work = active.workMinutes && active.workMinutes > 0 ? active.workMinutes : 25;
  const brk = active.breakMinutes && active.breakMinutes > 0 ? active.breakMinutes : 5;
  return { workMs: work * 60_000, breakMs: brk * 60_000 };
}

export interface CountdownState {
  /** "none" for focus mode, which has no countdown. */
  kind: "none" | "pomodoro" | "practice-test";
  /** Short label for the current block, e.g. "Work block 2" or "Break". */
  label: string;
  /** Time left in the current block. 0 once the block is over. */
  remainingMs: number;
  /** Practice test only: how far past the time limit the student has gone. */
  overMs: number;
}

/**
 * Returns a key for the milestone the student has reached, or null if none. The caller
 * fires the alarm only when the key differs from the last one it handled.
 */
export function milestoneKey(active: ActiveStint, now: number = Date.now()): string | null {
  const t = calculateActiveStintTimes(active, now);

  if (active.mode === "pomodoro") {
    const { workMs, breakMs } = pomodoroDurations(active);
    if (t.isInPit && active.pitStartedAt) {
      const pitStart = new Date(active.pitStartedAt).getTime();
      const pitMs = Math.max(0, now - pitStart);
      if (pitMs >= breakMs) return `break:${active.pitStartedAt}`;
      return null;
    }
    const blocks = Math.floor(t.elapsedStudyMs / workMs);
    return blocks >= 1 ? `work:${blocks}` : null;
  }

  if (active.mode === "practice-test") {
    const limit = (active.plannedMinutes || 0) * 60_000;
    return limit > 0 && t.elapsedStudyMs >= limit ? `test-end:${active.id}` : null;
  }

  return null;
}

export function countdownState(active: ActiveStint, now: number = Date.now()): CountdownState {
  const t = calculateActiveStintTimes(active, now);

  if (active.mode === "pomodoro") {
    const { workMs, breakMs } = pomodoroDurations(active);
    if (t.isInPit && active.pitStartedAt) {
      const pitMs = Math.max(0, now - new Date(active.pitStartedAt).getTime());
      return {
        kind: "pomodoro",
        label: "Break",
        remainingMs: Math.max(0, breakMs - pitMs),
        overMs: 0,
      };
    }
    const block = Math.floor(t.elapsedStudyMs / workMs) + 1;
    const intoBlock = t.elapsedStudyMs % workMs;
    return {
      kind: "pomodoro",
      label: `Work block ${block}`,
      remainingMs: workMs - intoBlock,
      overMs: 0,
    };
  }

  if (active.mode === "practice-test") {
    const limit = (active.plannedMinutes || 0) * 60_000;
    return {
      kind: "practice-test",
      label: t.elapsedStudyMs >= limit ? "Time is up" : "Time left",
      remainingMs: Math.max(0, limit - t.elapsedStudyMs),
      overMs: Math.max(0, t.elapsedStudyMs - limit),
    };
  }

  return { kind: "none", label: "", remainingMs: 0, overMs: 0 };
}
