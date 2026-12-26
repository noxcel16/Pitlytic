import React, { useMemo, useState } from "react";
import { AppData, TelemetryEvent } from "../../types";
import type { NormStint } from "../../engine/normalise";
import { lastNDays, addDays, todayKey, type DatePeriod } from "../../engine/time";
import { beforeAfter, detectAnomalies, fingerprint, journey, relationships, sessionDNA, timeLeakage } from "../../engine/investigations";
import { METRICS } from "../../engine/metrics";
import { formatMinutes } from "../../services/format";

const fmt = (v: number | null | undefined, digits = 1, suffix = "") => (v === null || v === undefined ? "—" : `${v.toFixed(digits)}${suffix}`);
const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(0)}%`);

const Card: React.FC<{ title: string; metric?: keyof typeof METRICS; children: React.ReactNode }> = ({ title, metric, children }) => (
  <section className="bg-surface border border-line rounded-lg p-5 space-y-3">
    <header className="flex items-baseline justify-between gap-3">
      <h3 className="text-xs font-mono uppercase tracking-wider text-ink-muted font-semibold">{title}</h3>
      {metric && <span className="text-[10px] text-ink-faint" title={`${METRICS[metric].formula}\n${METRICS[metric].limitations}`}>formula ⓘ</span>}
    </header>
    {children}
  </section>
);

const Empty: React.FC<{ text: string }> = ({ text }) => <p className="text-xs text-ink-faint">{text}</p>;

export const Investigations: React.FC<{ data: AppData; stints: NormStint[]; events: TelemetryEvent[] }> = ({ data, stints, events }) => {
  const now = Date.now();
  const last7: DatePeriod = lastNDays(7, now);
  const prev7: DatePeriod = { start: addDays(last7.start, -7), end: addDays(last7.start, -1) };
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = useMemo(() => {
    if (!stints.length) return null;
    return stints.find(s => s.id === selectedId) ?? stints[stints.length - 1];
  }, [stints, selectedId]);

  const dna = useMemo(() => (selected ? sessionDNA(selected, stints, events) : null), [selected, stints, events]);
  const ba = useMemo(() => beforeAfter(stints, prev7, last7), [stints, prev7.start, last7.start]);
  const fp = useMemo(() => fingerprint(stints, lastNDays(30, now)), [stints]);
  const leak = useMemo(() => timeLeakage(stints, events, data.tasks, lastNDays(30, now)), [stints, events, data.tasks]);
  const rels = useMemo(() => relationships(stints), [stints]);
  const anomalies = useMemo(() => detectAnomalies(stints, now), [stints]);
  const weeks = useMemo(() => journey(stints, lastNDays(56, now), "week"), [stints]);

  if (!stints.length) {
    return <Empty text="No recorded stints yet. Investigations appear once you have sessions to compare." />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {dna && (
        <Card title="Session DNA">
          <select
            value={selected?.id}
            onChange={e => setSelectedId(e.target.value)}
            className="w-full bg-surface-raised border border-line rounded px-2 py-1.5 text-xs text-ink"
          >
            {[...stints].reverse().slice(0, 50).map(s => (
              <option key={s.id} value={s.id}>{s.localDate} · {s.subjectName} · {formatMinutes(s.activeMin)}</option>
            ))}
          </select>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <Kv k="Active" v={formatMinutes(dna.activeMin)} />
            <Kv k="Paused" v={formatMinutes(dna.pauseMin)} />
            <Kv k="Planned" v={dna.plannedMin === null ? "not recorded" : `${dna.plannedMin} min`} />
            <Kv k="Active − planned" v={dna.planDeltaMin === null ? "—" : `${dna.planDeltaMin > 0 ? "+" : ""}${dna.planDeltaMin} min`} />
            <Kv k="Focus" v={dna.stint.focus ? `${dna.stint.focus}/4` : "not rated"} />
            <Kv k="Difficulty" v={dna.stint.difficulty ? `${dna.stint.difficulty}/3` : "not rated"} />
          </dl>
          {dna.timeline ? (
            <div className="flex h-3 rounded overflow-hidden border border-line-strong" title="Timeline">
              {dna.timeline.map((seg, i) => {
                const total = dna.timeline!.reduce((a, b) => a + (b.endMs - b.startMs), 0) || 1;
                return <div key={i} style={{ width: `${((seg.endMs - seg.startMs) / total) * 100}%` }} className={seg.kind === "active" ? "bg-[var(--accent-color)]" : "bg-amber-500/60"} />;
              })}
            </div>
          ) : (
            <Empty text="No timeline recorded for this session (sessions logged before v0.4 or by hand only have totals)." />
          )}
          <p className="text-xs text-ink-muted">
            Similar sessions ({dna.similar.reliability}, n = {dna.similar.sessions}):{" "}
            {dna.similar.sessions >= 3 && dna.similar.medianActiveMin !== null
              ? `median ${Math.round(dna.similar.medianActiveMin)} min; this session is at the ${Math.round(dna.similar.percentile ?? 0)}th percentile.`
              : "not enough comparable sessions."}
          </p>
          {dna.stint.notes && <p className="text-xs text-ink-faint italic">“{dna.stint.notes}”</p>}
        </Card>
      )}

      <Card title="Before / After (last 7 days vs previous 7)">
        <p className="text-[11px] text-ink-faint">
          {prev7.start} → {prev7.end} vs {last7.start} → {last7.end}. Sessions: {ba.a.sessions} vs {ba.b.sessions}.
        </p>
        <table className="w-full text-xs">
          <tbody>
            {ba.rows.map(r => (
              <tr key={r.metric} className="border-t border-line">
                <td className="py-1.5 text-ink-muted">{r.label}</td>
                <td className="py-1.5 text-right font-mono text-ink-muted">{fmt(r.a, 1)}</td>
                <td className="py-1.5 text-right font-mono text-ink">{fmt(r.b, 1)}</td>
                <td className="py-1.5 text-right font-mono text-ink-faint">{pct(r.pct)}</td>
                <td className="py-1.5 text-right text-[10px] text-ink-faint w-24">
                  {r.verdict === "improved" ? "better" : r.verdict === "declined" ? "worse" : r.verdict === "no-change" ? "no change" : r.verdict === "not-comparable" ? "n/a" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[10px] text-ink-faint">“Better” is only shown where the metric has a clear direction. A longer or shorter session is not labelled either way.</p>
      </Card>

      <Card title="Study Fingerprint (last 30 days)" metric="activeMinutes">
        {fp.sampleSize === 0 ? <Empty text="No stints in the last 30 days." /> : (
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <Kv k="Sample size" v={`${fp.sampleSize} (${fp.reliability})`} />
            <Kv k="Days with study" v={fp.dataCoverage === null ? "—" : `${Math.round(fp.dataCoverage * 100)}%`} />
            <Kv k="Median session" v={fmt(fp.medianSessionMin, 0, " min")} />
            <Kv k="Sessions / week" v={fmt(fp.sessionsPerWeek, 1)} />
            <Kv k="Usual time" v={fp.dominantPeriod ? `${fp.dominantPeriod.period} (${Math.round(fp.dominantPeriod.share * 100)}%)` : "—"} />
            <Kv k="Subject spread" v={fp.subjectEntropy === null ? "needs 2+ subjects" : `${Math.round(fp.subjectEntropy * 100)} / 100`} />
            <Kv k="Median pause share" v={fp.medianPauseRatio === null ? "—" : `${Math.round(fp.medianPauseRatio * 100)}%`} />
            <Kv k="Focus / difficulty" v={`${fmt(fp.focus, 1)} / ${fmt(fp.difficulty, 1)}`} />
          </dl>
        )}
        {fp.history.length > 1 && (
          <div className="text-[11px] text-ink-faint font-mono">
            {fp.history.map(h => `${h.month}: ${h.sessions} sessions, median ${h.medianSessionMin ?? "—"} min`).join("  ·  ")}
          </div>
        )}
      </Card>

      <Card title="Time Leakage (last 30 days)" metric="pauseRatio">
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <Kv k="Planned sessions" v={String(leak.plannedSessions)} />
          <Kv k="Planned" v={`${leak.plannedMin} min`} />
          <Kv k="Active on those" v={`${leak.activeOnPlannedMin} min`} />
          <Kv k="Gap" v={pct(leak.gapPct)} />
          <Kv k="Paused" v={`${leak.pausedMin} min`} />
          <Kv k="Cancelled" v={leak.cancelledSessions === null ? "no history" : String(leak.cancelledSessions)} />
          <Kv k="Tasks past due, open" v={String(leak.incompleteTasksDue)} />
        </dl>
        {leak.statement ? <p className="text-xs text-ink-muted">{leak.statement}</p> : <Empty text="Needs at least 3 planned sessions in the period before a statement is made." />}
      </Card>

      <Card title="Study Relationships">
        <div className="space-y-3">
          {rels.map(r => (
            <div key={r.id} className="text-xs space-y-1 border-t border-line pt-2 first:border-0 first:pt-0">
              <div className="text-ink">{r.question}</div>
              <div className="text-ink-faint">{r.method} · n = {r.n} · {r.reliability}</div>
              {r.correlation ? (
                <div className="font-mono text-ink-muted">
                  r = {r.correlation.r.toFixed(2)} ({r.strength})
                  {r.correlation.ci ? ` · 95% CI ${r.correlation.ci[0].toFixed(2)} to ${r.correlation.ci[1].toFixed(2)}` : " · CI needs n ≥ 10"}
                </div>
              ) : r.groups ? (
                <div className="font-mono text-ink-muted">
                  {r.groups.map(g => `${g.label}: ${g.median === null ? "—" : g.median.toFixed(1)} (n=${g.n})`).join("  ·  ")}
                  {r.effect && ` · Cliff's δ = ${r.effect.delta.toFixed(2)} (${r.effect.label})`}
                </div>
              ) : <div className="text-ink-faint">Not enough data.</div>}
              <div className="text-[10px] text-ink-faint">{r.note}</div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Anomalies">
        {anomalies.anomalies.length === 0 ? <Empty text={anomalies.message} /> : (
          <ul className="space-y-2 text-xs">
            {anomalies.anomalies.map((a, i) => (
              <li key={i} className="text-ink-muted">
                <span className="font-mono text-ink-faint">{a.date}</span> · {a.reason}
              </li>
            ))}
          </ul>
        )}
        {anomalies.anomalies.length > 0 && <p className="text-[10px] text-ink-faint">{anomalies.message}</p>}
      </Card>

      <Card title="Study Journey (last 8 weeks)">
        <table className="w-full text-xs">
          <tbody>
            {weeks.map(w => (
              <tr key={w.key} className="border-t border-line">
                <td className="py-1 text-ink-muted font-mono">wk {w.key}</td>
                <td className="py-1 text-right font-mono text-ink">{formatMinutes(w.activeMin)}</td>
                <td className="py-1 text-right font-mono text-ink-faint">{w.sessions} s</td>
                <td className="py-1 text-right font-mono text-ink-faint">{fmt(w.avgSessionMin, 0, " avg")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

const Kv: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div className="bg-surface-raised border border-line rounded p-2">
    <dt className="text-[10px] text-ink-faint uppercase tracking-wide">{k}</dt>
    <dd className="text-ink font-mono">{v}</dd>
  </div>
);
