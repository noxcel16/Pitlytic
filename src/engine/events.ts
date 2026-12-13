import type { ActiveStint, Experiment, TelemetryEvent, TelemetryEventType, TelemetryEntityType, Task } from "../types";
import { parseTimestamp } from "./time";

export const EVENT_SCHEMA_VERSION = 1;

export type EventPayload = TelemetryEvent["payload"];

export function makeEvent(
  type: TelemetryEventType,
  entityType: TelemetryEntityType,
  entityId: string,
  timestampMs: number,
  payload: EventPayload = {}
): TelemetryEvent {
  const timestamp = new Date(timestampMs).toISOString();
  return { id: `${type}:${entityId}:${timestamp}`, type, timestamp, entityType, entityId, payload, schemaVersion: EVENT_SCHEMA_VERSION };
}

/** Appends events, skipping any whose id is already present (idempotent) or that are malformed. */
export function appendEvents(existing: TelemetryEvent[], incoming: TelemetryEvent[]): TelemetryEvent[] {
  const ids = new Set(existing.map(e => e.id));
  const next = [...existing];
  for (const e of incoming) {
    if (!isValidEvent(e) || ids.has(e.id)) continue;
    ids.add(e.id);
    next.push(e);
  }
  return next;
}

export function isValidEvent(e: unknown): e is TelemetryEvent {
  if (!e || typeof e !== "object") return false;
  const ev = e as Partial<TelemetryEvent>;
  return (
    typeof ev.id === "string" &&
    typeof ev.type === "string" &&
    typeof ev.entityId === "string" &&
    ev.entityId.length > 0 &&
    parseTimestamp(ev.timestamp) !== null
  );
}

/** Drops malformed events and duplicate ids; used on load/import so bad data cannot reach analytics. */
export function sanitizeEvents(events: unknown): TelemetryEvent[] {
  if (!Array.isArray(events)) return [];
  return appendEvents([], events as TelemetryEvent[]);
}

export const stintStartedEvent = (a: ActiveStint) =>
  makeEvent("STINT_STARTED", "stint", a.id, Date.parse(a.startedAt), {
    subjectId: a.subjectId,
    taskId: a.taskId ?? null,
    mode: a.mode,
    plannedMinutes: a.plannedMinutes ?? null,
  });

export const stintPausedEvent = (a: ActiveStint, atMs: number) => makeEvent("STINT_PAUSED", "stint", a.id, atMs, {});
export const stintResumedEvent = (a: ActiveStint, atMs: number) => makeEvent("STINT_RESUMED", "stint", a.id, atMs, {});

export const stintCompletedEvent = (sessionId: string, atMs: number, p: { studyMinutes: number; pitStopMinutes: number; stintId: string }) =>
  makeEvent("STINT_COMPLETED", "stint", sessionId, atMs, { ...p });

export const stintCancelledEvent = (a: ActiveStint, atMs: number, studyMinutes: number, pitMinutes: number) =>
  makeEvent("STINT_CANCELLED", "stint", a.id, atMs, {
    subjectId: a.subjectId,
    plannedMinutes: a.plannedMinutes ?? null,
    studyMinutes,
    pitStopMinutes: pitMinutes,
  });

export const taskCreatedEvent = (t: Task, atMs: number) =>
  makeEvent("TASK_CREATED", "task", t.id, atMs, { subjectId: t.subjectId, estimatedMinutes: t.estimatedMinutes ?? null });

export const taskCompletedEvent = (t: Task, atMs: number) =>
  makeEvent("TASK_COMPLETED", "task", t.id, atMs, { subjectId: t.subjectId, actualMinutes: t.actualMinutes ?? null });

export const experimentStartedEvent = (e: Experiment, atMs: number) =>
  makeEvent("EXPERIMENT_STARTED", "experiment", e.id, atMs, { variable: e.variable });

export const experimentCompletedEvent = (e: Experiment, atMs: number) =>
  makeEvent("EXPERIMENT_COMPLETED", "experiment", e.id, atMs, { variable: e.variable });

export function eventsForEntity(events: TelemetryEvent[], entityId: string): TelemetryEvent[] {
  return events
    .filter(e => e.entityId === entityId)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}
