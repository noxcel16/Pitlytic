import React, { useState } from "react";
import { Experiment, ExperimentOutcomeId, ExperimentVariable } from "../../types";
import type { NormStint } from "../../engine/normalise";
import { computeExperiment, EXPERIMENT_OUTCOME_LABEL, experimentPeriodsValid } from "../../engine/investigations";
import { todayKey } from "../../engine/time";

const VARIABLES: { id: ExperimentVariable; label: string; hint: string }[] = [
  { id: "session_length", label: "Session length", hint: "e.g. 25-min vs 50-min sessions (filter baseline/trial by active minutes)" },
  { id: "time_of_day", label: "Time of day", hint: "e.g. morning vs evening sessions" },
  { id: "study_mode", label: "Study mode", hint: "e.g. focus vs pomodoro" },
  { id: "breaks", label: "Breaks", hint: "e.g. sessions with no pit stop vs with pit stops" },
];

const OUTCOMES: ExperimentOutcomeId[] = ["focus_mean", "accomplishment_mean", "avg_session_min", "planning_accuracy", "pause_ratio"];

const STATUS_LABEL: Record<Experiment["status"], string> = { draft: "Draft", running: "Running", completed: "Completed", abandoned: "Abandoned" };

interface Props {
  experiments: Experiment[];
  stints: NormStint[];
  onSave: (exp: Experiment) => void;
}

export const ExperimentsPanel: React.FC<Props> = ({ experiments, stints, onSave }) => {
  const [creating, setCreating] = useState(false);
  // Only drafts can be edited. Running or finished experiments keep their setup, so results stay honest.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = todayKey();
  const [draft, setDraft] = useState({
    name: "",
    hypothesis: "",
    variable: "time_of_day" as ExperimentVariable,
    baselineStart: today, baselineEnd: today, trialStart: today, trialEnd: today,
    outcomes: ["focus_mean", "avg_session_min"] as ExperimentOutcomeId[],
  });

  const startEdit = (exp: Experiment) => {
    setEditingId(exp.id);
    setCreating(true);
    setError(null);
    setDraft({
      name: exp.name,
      hypothesis: exp.hypothesis,
      variable: exp.variable,
      baselineStart: exp.baselineStart, baselineEnd: exp.baselineEnd,
      trialStart: exp.trialStart, trialEnd: exp.trialEnd,
      outcomes: exp.outcomes,
    });
  };

  const closeForm = () => {
    setCreating(false);
    setEditingId(null);
    setError(null);
  };

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return setError("Give the experiment a name.");
    if (!draft.hypothesis.trim()) return setError("Write a hypothesis, e.g. “Morning sessions give higher focus.”");
    if (draft.outcomes.length === 0) return setError("Pick at least one outcome to measure.");
    const periodErr = experimentPeriodsValid(draft);
    if (periodErr) return setError(periodErr);
    const existing = editingId ? experiments.find(x => x.id === editingId) : undefined;
    if (editingId && (!existing || existing.status !== "draft")) return setError("Only draft experiments can be edited.");
    const exp: Experiment = {
      ...(existing ?? {}),
      id: existing ? existing.id : `exp-${Date.now()}`,
      name: draft.name.trim(),
      hypothesis: draft.hypothesis.trim(),
      variable: draft.variable,
      status: "draft",
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      baselineStart: draft.baselineStart, baselineEnd: draft.baselineEnd,
      trialStart: draft.trialStart, trialEnd: draft.trialEnd,
      baselineFilter: {},
      trialFilter: draft.variable === "time_of_day" ? { periods: ["morning"] } : draft.variable === "breaks" ? { breaks: "some" } : {},
      outcomes: draft.outcomes,
    } as Experiment;
    onSave(exp);
    closeForm();
  };

  const setStatus = (exp: Experiment, status: Experiment["status"]) => {
    const now = new Date().toISOString();
    if (status === "running") return onSave({ ...exp, status, startedAt: now });
    if (status === "completed") return onSave({ ...exp, status, completedAt: now, result: computeExperiment(exp, stints) });
    onSave({ ...exp, status });
  };

  const refreshResult = (exp: Experiment) => onSave({ ...exp, result: computeExperiment(exp, stints) });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-ink-faint max-w-xl">
          Compare two periods you chose in advance. Results are observations from your own records. They do not prove cause.
        </p>
        {!creating && (
          <button onClick={() => { setEditingId(null); setCreating(true); }} className="px-3 py-1.5 bg-[var(--accent-color)] text-white rounded text-xs font-medium">New experiment</button>
        )}
      </div>

      {creating && (
        <form onSubmit={create} className="bg-surface border border-line rounded-lg p-5 space-y-3 text-xs">
          <input className="w-full bg-surface-raised border border-line rounded px-2 py-1.5 text-ink" placeholder="Name (e.g. Morning focus test)" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          <textarea rows={2} className="w-full bg-surface-raised border border-line rounded px-2 py-1.5 text-ink" placeholder="Hypothesis" value={draft.hypothesis} onChange={e => setDraft({ ...draft, hypothesis: e.target.value })} />
          <div>
            <label className="text-ink-muted block mb-1">What do you change?</label>
            <select className="w-full bg-surface-raised border border-line rounded px-2 py-1.5 text-ink" value={draft.variable} onChange={e => setDraft({ ...draft, variable: e.target.value as ExperimentVariable })}>
              {VARIABLES.map(v => <option key={v.id} value={v.id}>{v.label} — {v.hint}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DateRange label="Baseline (before)" start={draft.baselineStart} end={draft.baselineEnd} onChange={(s, e2) => setDraft({ ...draft, baselineStart: s, baselineEnd: e2 })} />
            <DateRange label="Trial (after change)" start={draft.trialStart} end={draft.trialEnd} onChange={(s, e2) => setDraft({ ...draft, trialStart: s, trialEnd: e2 })} />
          </div>
          <div className="flex flex-wrap gap-2">
            {OUTCOMES.map(o => (
              <label key={o} className="flex items-center gap-1.5 text-ink-muted">
                <input type="checkbox" checked={draft.outcomes.includes(o)} onChange={e => setDraft({ ...draft, outcomes: e.target.checked ? [...draft.outcomes, o] : draft.outcomes.filter(x => x !== o) })} />
                {EXPERIMENT_OUTCOME_LABEL[o]}
              </label>
            ))}
          </div>
          {error && <p className="text-red-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeForm} className="px-3 py-1.5 text-ink-muted">Cancel</button>
            <button type="submit" className="px-3 py-1.5 bg-[var(--accent-color)] text-white rounded">{editingId ? "Save changes" : "Create draft"}</button>
          </div>
        </form>
      )}

      {experiments.length === 0 && !creating && <p className="text-xs text-ink-faint">No experiments yet.</p>}

      {experiments.map(exp => (
        <div key={exp.id} className="bg-surface border border-line rounded-lg p-5 space-y-3 text-xs">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <div className="text-sm text-ink font-semibold">{exp.name}</div>
              <div className="text-ink-muted italic">“{exp.hypothesis}”</div>
            </div>
            <span className="text-[10px] uppercase tracking-wider text-ink-faint">{STATUS_LABEL[exp.status]}</span>
          </div>
          <div className="text-ink-faint font-mono">Baseline {exp.baselineStart} → {exp.baselineEnd} · Trial {exp.trialStart} → {exp.trialEnd}</div>

          <div className="flex gap-2">
            {exp.status === "draft" && <button onClick={() => startEdit(exp)} className="px-2.5 py-1 bg-surface-raised border border-line-strong rounded text-ink-muted">Edit</button>}
            {exp.status === "draft" && <button onClick={() => setStatus(exp, "running")} className="px-2.5 py-1 bg-surface-raised border border-line-strong rounded text-ink-muted">Start</button>}
            {exp.status === "running" && <button onClick={() => setStatus(exp, "completed")} className="px-2.5 py-1 bg-surface-raised border border-line-strong rounded text-ink-muted">Complete & analyse</button>}
            {exp.status === "completed" && <button onClick={() => refreshResult(exp)} className="px-2.5 py-1 bg-surface-raised border border-line-strong rounded text-ink-muted">Recalculate</button>}
            {(exp.status === "draft" || exp.status === "running") && <button onClick={() => setStatus(exp, "abandoned")} className="px-2.5 py-1 text-ink-faint">Abandon</button>}
          </div>

          {exp.result && (
            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-ink-muted">{exp.result.headline}</p>
              <p className="text-ink-faint">Sessions: baseline {exp.result.baseline.sessionCount}, trial {exp.result.trial.sessionCount}</p>
              <table className="w-full">
                <tbody>
                  {exp.result.outcomes.map(o => (
                    <tr key={o.outcome} className="border-t border-line">
                      <td className="py-1 text-ink-muted">{EXPERIMENT_OUTCOME_LABEL[o.outcome]}</td>
                      <td className="py-1 text-right font-mono text-ink-muted">{o.baseline === null ? "—" : o.baseline.toFixed(2)} → {o.trial === null ? "—" : o.trial.toFixed(2)}</td>
                      <td className="py-1 text-right font-mono text-ink-faint">n {o.nBaseline}/{o.nTrial}</td>
                      <td className="py-1 text-right text-ink-faint">{o.reliable ? (o.effectLabel ?? "") : "too few sessions"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="list-disc pl-4 text-ink-faint space-y-0.5">
                {exp.result.limitations.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

const DateRange: React.FC<{ label: string; start: string; end: string; onChange: (s: string, e: string) => void }> = ({ label, start, end, onChange }) => (
  <div className="space-y-1">
    <span className="text-ink-muted block">{label}</span>
    <div className="flex gap-1.5">
      <input type="date" value={start} onChange={e => onChange(e.target.value, end)} className="flex-1 bg-surface-raised border border-line rounded px-2 py-1 text-ink" />
      <input type="date" value={end} onChange={e => onChange(start, e.target.value)} className="flex-1 bg-surface-raised border border-line rounded px-2 py-1 text-ink" />
    </div>
  </div>
);
