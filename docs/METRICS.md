# Pitlytic 0.4 — Metric definitions

Every number in the app comes from `src/engine/metrics.ts` (registry `METRICS`) or `src/engine/investigations.ts`.
If a metric has too little data it shows `—` or "n/a". It is never shown as 0.

## Five-axis profile (replaces v0.3's Volume / Completion / Discipline)

| Axis | Formula | Minimum data |
|---|---|---|
| Consistency | active days in last 14 ÷ 14 × 100 | 7 days of history |
| Focus | (mean focus 1–4 − 1) ÷ 3 × 100, last 30 days | 3 rated stints |
| Planning accuracy | share of planned live sessions with active ≥ 80% of plan | 3 planned live sessions |
| Accomplishment | (mean rating 1–4 − 1) ÷ 3 × 100, last 60 days | 3 rated stints |
| Study balance | normalised Shannon entropy of subject minutes, last 30 days × 100 | 5 stints, 2+ subjects |

No overall score is computed. Axes are not weighted.

## Investigations

- **Session DNA** — active, paused, planned, timeline (only if events were recorded), percentile vs similar sessions of the same subject and mode (needs 3+).
- **Before/After** — two date periods. Percentage change is null when the baseline is 0. "Better/worse" is only shown for metrics with a clear direction (activeDays, focus, accomplishment, plan adherence higher = better; pause ratio lower = better). Session length and volume are neutral.
- **Study Fingerprint** — sample size, reliability band, day coverage, median session, usual period of day, subject spread (entropy), pause share, focus and difficulty means, monthly history.
- **Time Leakage** — planned vs active gap = (active − planned) ÷ planned over planned sessions. A statement is produced only with 3+ planned sessions. Cancelled count is null when no event history exists.
- **Study Relationships** — Spearman (duration vs accomplishment, pause share vs active time), Pearson (elapsed vs focus), Cliff's δ (morning vs evening focus), group medians (subject session length). Confidence intervals only with n ≥ 10.
- **Anomaly Detection** — modified z-score = 0.6745 × (x − median) ÷ MAD, flagged at |z| ≥ 3.5. Applies to session length and to 7-day average sessions per day against a 28-day baseline. Requires 14 days of history.
- **Study Journey** — daily / weekly (Monday start) / monthly buckets, local dates.
- **Experiments** — two user-chosen, non-overlapping periods with optional filters. Reports medians, Cliff's δ, and a "reliable" flag only when both groups have 10+ sessions. Always states that results are observations, not proof of cause.

## Reliability bands (sample size n)

| n | Band |
|---|---|
| < 10 | insufficient (no conclusions shown) |
| 10–29 | tentative |
| 30–99 | moderate |
| ≥ 100 | good |

## Known limitations

- Focus, accomplishment and difficulty are self-reported.
- Pause timing is only known for sessions recorded live after v0.4. Retrospective entries have totals only.
- Correlations and experiment differences are associations within one person's records.
- Day boundaries use the device's local timezone at the time the stint started.
