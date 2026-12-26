import React, { useState } from "react";
import { Subject, Task, StintMode } from "../types";
import { X, Play } from "lucide-react";

interface StintSetupProps {
  subjects: Subject[];
  tasks: Task[];
  preselectedTask?: Task;
  initialSubjectId?: string;
  initialTaskId?: string;
  onStartStint?: (params: {
    subjectId: string;
    taskId?: string;
    mode: StintMode;
    plannedMinutes: number;
    workMinutes?: number;
    breakMinutes?: number;
    label?: string;
  }) => void;
  onStart?: (params: {
    subjectId: string;
    taskId?: string;
    mode: StintMode;
    plannedMinutes?: number;
    workMinutes?: number;
    breakMinutes?: number;
    label?: string;
  }) => void;
  onClose: () => void;
}

export const StintSetup: React.FC<StintSetupProps> = ({
  subjects,
  tasks,
  preselectedTask,
  initialSubjectId,
  initialTaskId,
  onStartStint,
  onStart,
  onClose,
}) => {
  const activeSubjects = subjects.filter((s) => !s.archived);
  const openTasks = tasks.filter((t) => t.status !== "done");

  const effectiveSubjectId =
    preselectedTask?.subjectId ||
    initialSubjectId ||
    activeSubjects[0]?.id ||
    "";
  const effectiveTaskId = preselectedTask?.id || initialTaskId || "";
  const effectiveDuration = preselectedTask?.estimatedMinutes || 45;

  const [subjectId, setSubjectId] = useState(effectiveSubjectId);
  const [taskId, setTaskId] = useState(effectiveTaskId);
  const [mode, setMode] = useState<StintMode>("focus");
  const [plannedMinutes, setPlannedMinutes] = useState<number>(effectiveDuration);
  const [customMinutes, setCustomMinutes] = useState<string>(effectiveDuration.toString());
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [label, setLabel] = useState("");
  const [workMinutes, setWorkMinutes] = useState<string>("25");
  const [breakMinutes, setBreakMinutes] = useState<string>("5");

  const handleTaskChange = (selectedTaskId: string) => {
    setTaskId(selectedTaskId);
    if (selectedTaskId) {
      const task = tasks.find((t) => t.id === selectedTaskId);
      if (task) {
        setSubjectId(task.subjectId);
        if (task.estimatedMinutes) {
          setPlannedMinutes(task.estimatedMinutes);
          setCustomMinutes(task.estimatedMinutes.toString());
        }
      }
    }
  };

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) return;

    const finalPlanned = isCustom
      ? Math.max(1, parseInt(customMinutes, 10) || 45)
      : plannedMinutes;
    const work = Math.max(1, parseInt(workMinutes, 10) || 25);
    const brk = Math.max(1, parseInt(breakMinutes, 10) || 5);

    const payload = {
      subjectId,
      taskId: taskId || undefined,
      mode,
      // Pomodoro is driven by its work/break lengths; the planned total is the whole run.
      plannedMinutes: mode === "pomodoro" ? work + brk : finalPlanned,
      workMinutes: mode === "pomodoro" ? work : undefined,
      breakMinutes: mode === "pomodoro" ? brk : undefined,
      label: label.trim() || undefined,
    };

    if (onStartStint) {
      onStartStint(payload);
    } else if (onStart) {
      onStart(payload);
    }
    onClose();
  };

  const durationPresets = [
    { label: "25 min", value: 25 },
    { label: "45 min", value: 45 },
    { label: "60 min", value: 60 },
    { label: "90 min", value: 90 },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        id="stint-setup-modal"
        className="w-full max-w-md bg-surface border border-line rounded-lg shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h3 className="text-sm font-semibold text-ink">
            Start New Stint
          </h3>
          <button
            onClick={onClose}
            className="text-ink-faint hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleStart} className="p-5 space-y-4">
          {/* Mode */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted block">
              Stint Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "focus", label: "Focus", desc: "Open study timer" },
                { id: "pomodoro", label: "Pomodoro", desc: "25/5 intervals" },
                { id: "practice-test", label: "Practice Test", desc: "Timed exam" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id as StintMode)}
                  className={`p-2.5 text-left rounded border transition-colors ${
                    mode === item.id
                      ? "bg-surface-raised border-[var(--accent-color)] text-white"
                      : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                  }`}
                >
                  <p className="text-xs font-medium">{item.label}</p>
                  <p className="text-[10px] text-ink-faint mt-0.5">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Subject *
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            >
              {activeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
          </div>

          {/* Linked Task */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Linked Task (Optional)
            </label>
            <select
              value={taskId}
              onChange={(e) => handleTaskChange(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            >
              <option value="">-- No specific task --</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          {mode === "pomodoro" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pomo-work" className="text-xs font-medium text-ink-muted block">Work block (min)</label>
                <input id="pomo-work" type="number" min="1" step="1" value={workMinutes} onChange={(e) => setWorkMinutes(e.target.value)}
                  className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)]" />
              </div>
              <div className="space-y-1">
                <label htmlFor="pomo-break" className="text-xs font-medium text-ink-muted block">Break (min)</label>
                <input id="pomo-break" type="number" min="1" step="1" value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value)}
                  className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)]" />
              </div>
            </div>
          )}

          {/* Target Duration */}
          {mode !== "pomodoro" && <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted block">
              Target Duration
            </label>
            <div className="grid grid-cols-4 gap-2">
              {durationPresets.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    setPlannedMinutes(preset.value);
                    setIsCustom(false);
                  }}
                  className={`py-1.5 text-xs rounded border transition-colors ${
                    !isCustom && plannedMinutes === preset.value
                      ? "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                      : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCustom(true)}
                className={`py-1 px-2.5 text-xs rounded border transition-colors ${
                  isCustom
                    ? "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                    : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                }`}
              >
                Custom:
              </button>
              <input
                type="number"
                min="1"
                step="1"
                disabled={!isCustom}
                value={customMinutes}
                onChange={(e) => {
                  setCustomMinutes(e.target.value);
                  setIsCustom(true);
                }}
                className={`w-20 bg-surface-raised border rounded px-2.5 py-1 text-xs text-white focus:outline-none transition-colors ${
                  isCustom ? "border-[var(--accent-color)]" : "border-line opacity-50"
                }`}
              />
              <span className="text-xs text-ink-faint">minutes</span>
            </div>
          </div>}

          {/* Note */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Stint Note (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Chapter 4 problem set, essay outline"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white text-xs font-medium rounded transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start New Stint</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
