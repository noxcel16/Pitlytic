import React from "react";
import type { AxisValue } from "../engine/metrics";
import type { SubjectStats, DailyStudyLog } from "../services/analytics";
import { Section, Mono } from "./ui";
import { formatMinutes } from "../services/format";
import { METRICS } from "../engine/metrics";

/** Five-axis profile. Kept as a small radar plus a readable list: the list carries the numbers. */
const AXIS_HELP: Record<string, { short: string; insight: string }> = {
  consistency: { short: "Consistency", insight: "Do you study on most days, or in occasional bursts?" },
  focus: { short: "Focus", insight: "How focused did you feel during your sessions? Low values suggest changing the setting or the timing of your sessions." },
  planning: { short: "Planning", insight: "Do you finish what you planned? A low score means plans are too long or too short for you." },
  accomplishment: { short: "Done", insight: "Did the sessions get you where you meant to go? A low score with high focus can mean the goal was too big." },
  balance: { short: "Balance", insight: "Is your time spread across subjects? High is not always better: exam weeks may need one subject." },
};

export const FiveAxisPentagon: React.FC<{ axes: AxisValue[] }> = ({ axes }) => {
  const hasAny = axes.some(a => a.score !== null);
  const size = 220;
  const c = size / 2;
  const R = 84;
  const angles = [-90, -18, 54, 126, 198];
  const pt = (deg: number, r: number) => ({ x: c + r * Math.cos((deg * Math.PI) / 180), y: c + r * Math.sin((deg * Math.PI) / 180) });
  const poly = (scale: (i: number) => number) => axes.map((_, i) => { const p = pt(angles[i], R * scale(i)); return `${p.x},${p.y}`; }).join(" ");
  return (
    <Section title="Profile" meta="0–100 per axis · tap a row for the formula">
      <p className="text-xs text-ink-faint mb-4 max-w-xl">
        Five separate measures, each scored 0 to 100 from your own records. Each one answers a different question, so a shape that looks lopsided is information, not a verdict. A dash means there is not enough data yet.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-8 items-start">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[220px] mx-auto overflow-visible" role="img" aria-label="Five-axis profile: consistency, focus, planning accuracy, accomplishment and study balance">
          {[0.5, 1].map(l => <polygon key={l} points={poly(() => l)} fill="none" stroke="var(--line)" strokeWidth="1" />)}
          {angles.map((a, i) => { const p = pt(a, R); return <line key={i} x1={c} y1={c} x2={p.x} y2={p.y} stroke="var(--line)" strokeWidth="1" />; })}
          {axes.map((a, i) => { const p = pt(angles[i], R + 16); return <text key={a.id} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="var(--ink-muted)">{AXIS_HELP[a.id]?.short ?? a.label}</text>; })}
          {hasAny && <polygon points={poly(i => Math.max(0.04, (axes[i].score ?? 0) / 100))} fill="var(--accent-subtle)" stroke="var(--accent-color)" strokeWidth="1.5" />}
        </svg>
        <ul className="divide-y divide-line">
          {axes.map(a => {
            const m = METRICS[a.id as keyof typeof METRICS];
            const help = AXIS_HELP[a.id];
            return (
              <li key={a.id} className="py-2.5">
                <details className="group">
                  <summary className="grid grid-cols-[1fr_auto] gap-x-4 cursor-pointer list-none">
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{a.label}</p>
                      <p className="text-xs text-ink-faint">{help?.insight}</p>
                      <p className="text-[11px] text-ink-faint mt-0.5">{a.reason ?? `${a.raw} ${a.unit} · from ${a.n} records`}</p>
                    </div>
                    <Mono className={`text-lg self-center ${a.score === null ? "text-ink-faint" : "text-ink"}`}>{a.score === null ? "—" : `${a.score}`}</Mono>
                  </summary>
                  {m && (
                    <dl className="mt-2 space-y-1.5 text-xs text-ink-muted pl-0">
                      <div><dt className="inline text-ink">What it measures: </dt><dd className="inline">{m.description}</dd></div>
                      <div><dt className="inline text-ink">How it's calculated: </dt><dd className="inline font-mono text-[11px]">{m.formula}</dd></div>
                      <div><dt className="inline text-ink">Needs: </dt><dd className="inline">{m.minData}</dd></div>
                      <div><dt className="inline text-ink">Keep in mind: </dt><dd className="inline">{m.limitations}</dd></div>
                    </dl>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
};

/** Last-7-days bars, drawn with plain divs. Heights are relative to the largest day, starting at zero. */
export const DailyStudyChart: React.FC<{ logs: DailyStudyLog[]; targetMinutes: number }> = ({ logs, targetMinutes }) => {
  const max = Math.max(1, ...logs.map(l => l.studyMinutes), targetMinutes / 1);
  const total = logs.reduce((a, l) => a + l.studyMinutes, 0);
  const totalWhole = Math.round(total);
  return (
    <Section title="Last 7 days" meta={`${Math.floor(totalWhole / 60)}h ${totalWhole % 60}m`}>
      <div className="relative flex items-end gap-3 h-40 pt-2">
        {targetMinutes > 0 && <div className="absolute left-0 right-0 border-t border-dashed border-line-strong" style={{ bottom: `${(targetMinutes / max) * 100 * 0.85 + 22}px` }} aria-hidden />}
        {logs.map(l => (
          <div key={l.date} className="flex-1 flex flex-col items-center justify-end h-full gap-2" title={`${l.displayDate}: ${formatMinutes(l.studyMinutes)}`}>
            <Mono className="text-[10px] text-ink-faint">{l.studyMinutes ? Math.round(l.studyMinutes) : ""}</Mono>
            <div className="w-full max-w-[28px] rounded-[3px] bg-accent/80" style={{ height: `${Math.max(l.studyMinutes ? 3 : 0, (l.studyMinutes / max) * 100 * 0.85)}%` }} />
            <span className="text-[10px] text-ink-faint">{l.displayDate.split(",")[0]}</span>
          </div>
        ))}
      </div>
    </Section>
  );
};

/** Subject shares as rows with a single hairline bar each. */
export const SubjectDistributionChart: React.FC<{ subjects: SubjectStats[] }> = ({ subjects }) => {
  const active = subjects.filter(s => s.totalMinutes > 0);
  return (
    <Section title="By subject" meta={`${active.length} active`}>
      {active.length === 0 ? (
        <p className="text-sm text-ink-muted">No study time recorded yet.</p>
      ) : (
        <ul className="space-y-4">
          {active.map(s => (
            <li key={s.subjectId} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <span className="flex items-center gap-2 min-w-0"><span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} /><span className="truncate text-ink">{s.subjectName}</span></span>
                <Mono className="text-ink-muted text-xs">{Math.floor(s.totalMinutes / 60)}h {s.totalMinutes % 60}m · {s.percentage}%</Mono>
              </div>
              <div className="h-px bg-line relative"><div className="absolute left-0 -top-px h-[3px] rounded-full" style={{ width: `${s.percentage}%`, background: s.color }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};
