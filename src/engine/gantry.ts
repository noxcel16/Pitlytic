/**
 * Start-gantry timing, matching the F1 start procedure:
 * - five red lights come on one at a time, one second apart
 * - once all five are lit, a random hold of 0.2 to 3.0 seconds, then all go out
 * Source: FIA recommended light signals (0.2 to 3.0 s preset delay) and F1 coverage
 * describing one second between lights. The random hold is taken as uniform across the
 * range; the FIA does not publish its distribution.
 */

export const GANTRY_LIGHT_INTERVAL_MS = 1000;
export const GANTRY_HOLD_MIN_MS = 200;
export const GANTRY_HOLD_MAX_MS = 3000;

export interface GantrySchedule {
  /** Times (ms from start) at which light 1..5 come on. */
  lightTimes: number[];
  /** Time (ms from start) at which all lights go out. */
  lightsOutAt: number;
  /** The random hold that was drawn, in ms. */
  holdMs: number;
}

export function gantrySchedule(random: () => number = Math.random): GantrySchedule {
  const lightTimes = [1, 2, 3, 4, 5].map((n) => n * GANTRY_LIGHT_INTERVAL_MS);
  const r = Math.min(1, Math.max(0, random()));
  const holdMs = GANTRY_HOLD_MIN_MS + r * (GANTRY_HOLD_MAX_MS - GANTRY_HOLD_MIN_MS);
  return { lightTimes, lightsOutAt: lightTimes[4] + holdMs, holdMs };
}
