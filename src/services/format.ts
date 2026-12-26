/**
 * Formats a duration given in minutes (may be fractional).
 * Under a minute: "45 s". Otherwise whole minutes, with seconds when there are some: "2 min 30 s".
 */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "—";
  const totalSeconds = Math.round(Math.max(0, minutes) * 60);
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs === 0 ? `${mins} min` : `${mins} min ${secs} s`;
}

/** Short form for tight spaces: "2:30" style is avoided; "2m 30s" or "45s". */
export function formatMinutesShort(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return "—";
  const totalSeconds = Math.round(Math.max(0, minutes) * 60);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}
