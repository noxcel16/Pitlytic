import type { DayPeriod } from "../types";

/**
 * All "which day is this" logic lives here. Dates are LOCAL calendar days encoded
 * as "YYYY-MM-DD". Never use toISOString().slice(0, 10) for this: that is the UTC
 * date, which puts a 1 AM IST session on the previous day.
 */

const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

export function localDateKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now: number = Date.now()): string {
  return localDateKey(now);
}

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = KEY_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

/** Local midnight (ms) at the start of a date key. */
export function startOfDayMs(key: string): number {
  const m = KEY_RE.exec(key);
  if (!m) return NaN;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
}

/** Last millisecond of a local day. */
export function endOfDayMs(key: string): number {
  return startOfDayMs(addDays(key, 1)) - 1;
}

/** Calendar-day arithmetic that is safe across DST changes. */
export function addDays(key: string, days: number): string {
  const m = KEY_RE.exec(key);
  if (!m) return key;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole calendar days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  const ua = Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)));
  const ub = Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10)));
  return Math.round((ub - ua) / DAY_MS);
}

export function enumerateDays(start: string, end: string): string[] {
  const out: string[] = [];
  if (!isDateKey(start) || !isDateKey(end) || start > end) return out;
  let cur = start;
  // Hard cap protects the UI from absurd ranges (e.g. year 1900).
  for (let i = 0; i < 3660 && cur <= end; i++) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

/** 0 = Monday ... 6 = Sunday. */
export function weekdayIndex(key: string): number {
  const dow = new Date(startOfDayMs(key)).getDay(); // 0 = Sunday
  return (dow + 6) % 7;
}

/** Monday of the week containing the date. */
export function weekStartKey(key: string): string {
  return addDays(key, -weekdayIndex(key));
}

export function monthKey(key: string): string {
  return key.slice(0, 7);
}

export function hourOfDay(ms: number): number {
  return new Date(ms).getHours();
}

/** morning 05-11, afternoon 12-16, evening 17-21, night 22-04 (local time). */
export function periodOfDay(hour: number): DayPeriod {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

/** Parses an ISO timestamp. Returns null for anything that is not a real instant. */
export function parseTimestamp(value: unknown): number | null {
  if (typeof value !== "string" || value.length < 10) return null;
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return null;
  // Reject absurd years (e.g. 0001 or 9999) that signal corrupted data.
  const year = new Date(ms).getFullYear();
  if (year < 2000 || year > 2100) return null;
  return ms;
}

export interface DatePeriod {
  start: string; // inclusive local date
  end: string; // inclusive local date
}

export function periodLengthDays(p: DatePeriod): number {
  return isDateKey(p.start) && isDateKey(p.end) && p.start <= p.end ? diffDays(p.start, p.end) + 1 : 0;
}

export function lastNDays(n: number, now: number = Date.now()): DatePeriod {
  const end = localDateKey(now);
  return { start: addDays(end, -(n - 1)), end };
}
