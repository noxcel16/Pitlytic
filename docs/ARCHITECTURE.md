# Pitlytic 0.4 — Architecture

```
UI (pages/, components/)            read-only views; no maths
  └─ services/analytics.ts          thin views over normalised data
       └─ engine/                   pure functions, unit-tested
            time.ts                 local calendar dates (never UTC slices)
            stats.ts                median, MAD, Pearson, Spearman, Cliff's δ ...
            lifecycle.ts            the ONE timer implementation (pause/resume/finalise)
            normalise.ts            validation → NormStint; invalid records excluded, not deleted
            events.ts               STINT_* / EXPERIMENT_* events, idempotent ids
            metrics.ts              metric registry + five-axis profile
            investigations.ts       Session DNA, Before/After, Fingerprint, Leakage,
                                    Relationships, Anomalies, Journey, Experiments
            migrate.ts              schema versioning + count checks
  └─ services/storage.ts            localStorage, backups, import/export
```

## Data

- Persisted blob: `pitlytic_v0.4_data`, carries `schemaVersion: 4`.
- Active session: `pitlane_os_v0.3_active_stint` (kept so a running session survives the upgrade).
- v0.3 data is read once if the new key is empty; the old key is never modified.
- Unreadable or invalid stored data is copied to `pitlytic_backup_*` before anything else happens.
- Import saves the current data to `pitlytic_backup_pre_import` first. Reset saves `pre_reset`.

## Events

| Type | Written when | Entity |
|---|---|---|
| STINT_STARTED | Live session starts | session id |
| STINT_PAUSED / STINT_RESUMED | Pit stop toggled | session id |
| STINT_COMPLETED | Session saved | session id (also stored as `stint.sessionId`) |
| STINT_CANCELLED | Session discarded | session id |
| EXPERIMENT_STARTED / EXPERIMENT_COMPLETED | Experiment status change | experiment id |

Event id = `${type}:${entityId}:${isoTimestamp}`, so re-saving the same event is a no-op.

## Testing

`npm test` runs Vitest over `src/engine/__tests__/`. The suite covers time, stats, lifecycle, normalisation, events, metrics, investigations and migration. Local-date tests pass in Asia/Kolkata, America/Los_Angeles and Pacific/Kiritimati.
