import type { AppData, Experiment, Stint, Task } from "../types";
import { DEFAULT_SETTINGS, DEFAULT_SUBJECTS } from "../data";
import { sanitizeEvents } from "./events";

export const CURRENT_SCHEMA_VERSION = 4;

export interface MigrationReport {
  fromVersion: number;
  toVersion: number;
  steps: string[];
  warnings: string[];
  droppedEvents: number;
}

export type MigrationResult =
  | { ok: true; data: AppData; report: MigrationReport }
  | { ok: false; error: string };

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Counts of every user-owned collection, used to prove a migration lost nothing. */
export function collectionCounts(d: Partial<AppData>) {
  return {
    subjects: arr(d.subjects).length,
    tasks: arr(d.tasks).length,
    stints: arr(d.stints).length,
    practiceTests: arr(d.practiceTests).length,
    objectives: arr(d.objectives).length,
    campaigns: arr(d.campaigns).length,
    goals: arr(d.goals).length,
    offDays: arr(d.offDays).length,
  };
}

/**
 * Brings any stored/imported blob up to the current schema WITHOUT deleting user records.
 * Unknown extra fields are preserved. Throws away only what cannot be represented at all
 * (malformed events), and reports how many.
 */
export function migrateAppData(raw: unknown): MigrationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid data: expected a JSON object." };
  }
  const src = raw as Partial<AppData> & Record<string, unknown>;
  if (src.subjects !== undefined && !Array.isArray(src.subjects)) {
    return { ok: false, error: "Invalid data: 'subjects' must be a list." };
  }
  for (const key of ["tasks", "stints", "practiceTests", "objectives", "campaigns", "goals", "offDays"] as const) {
    if (src[key] !== undefined && !Array.isArray(src[key])) {
      return { ok: false, error: `Invalid data: '${key}' must be a list.` };
    }
  }

  const fromVersion = typeof src.schemaVersion === "number" && Number.isFinite(src.schemaVersion) ? src.schemaVersion : 3;
  const steps: string[] = [];
  const warnings: string[] = [];

  if (fromVersion > CURRENT_SCHEMA_VERSION) {
    warnings.push(`Data was written by a newer version (schema ${fromVersion}). Loaded as-is; some fields may be ignored.`);
  }

  const rawEvents = arr(src.events);
  const events = sanitizeEvents(src.events);
  const droppedEvents = rawEvents.length - events.length;
  if (droppedEvents > 0) warnings.push(`${droppedEvents} malformed or duplicate telemetry event(s) were not loaded.`);

  if (fromVersion < 4) steps.push("v3 -> v4: added telemetry event log and experiments (existing records untouched)");

  const subjects = arr<AppData["subjects"][number]>(src.subjects);

  const data: AppData = {
    ...(src as Partial<AppData>),
    subjects: subjects.length > 0 ? subjects : DEFAULT_SUBJECTS,
    tasks: arr<Task>(src.tasks),
    stints: arr<Stint>(src.stints),
    practiceTests: arr(src.practiceTests),
    objectives: arr(src.objectives),
    campaigns: arr(src.campaigns),
    goals: arr(src.goals),
    offDays: arr(src.offDays),
    events,
    experiments: arr<Experiment>(src.experiments),
    settings: { ...DEFAULT_SETTINGS, ...((src.settings as object) || {}), notifications: { ...DEFAULT_SETTINGS.notifications, ...(((src.settings as { notifications?: object } | undefined)?.notifications) || {}) } },
    schemaVersion: Math.max(CURRENT_SCHEMA_VERSION, fromVersion),
    activeStint: null,
  };

  // Migration validation: user-owned collections must be exactly as large as before.
  const before = collectionCounts(src);
  const after = collectionCounts(data);
  for (const k of Object.keys(before) as (keyof typeof before)[]) {
    if (k === "subjects" && before.subjects === 0) continue; // defaults were injected for an empty list
    if (before[k] !== after[k]) {
      return { ok: false, error: `Migration check failed: '${k}' had ${before[k]} records before and ${after[k]} after. Nothing was changed.` };
    }
  }

  return { ok: true, data, report: { fromVersion, toVersion: data.schemaVersion!, steps, warnings, droppedEvents } };
}
