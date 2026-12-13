import { localDateKey } from "../engine/time";
import React, { useState } from "react";
import { Subject, Task, StintMode, Focus, Difficulty, Stint, AccomplishmentRating } from "../types";
import { X, CheckCircle2 } from "lucide-react";

interface RetrospectiveLogModalProps {
  subjects: Subject[];
  tasks: Task[];
  initialSubjectId?: string;
  initialTaskId?: string;
  onSave: (stint: Omit<Stint, "id" | "createdAt">) => void;
  onClose: () => void;
}

export const RetrospectiveLogModal: React.FC<RetrospectiveLogModalProps> = ({
  subjects,
  tasks,
  initialSubjectId,
  initialTaskId,
  onSave,
  onClose,
}) => {
  const activeSubjects = subjects.filter((s) => !s.archived);
  const openTasks = tasks.filter((t) => t.status !== "done");

  const [subjectId, setSubjectId] = useState(
    initialSubjectId || activeSubjects[0]?.id || ""
  );
  const [taskId, setTaskId] = useState(initialTaskId || "");
  const [date, setDate] = useState(localDateKey(Date.now()));
  const [time, setTime] = useState("14:00");
  const [studyMinutes, setStudyMinutes] = useState("45");
  const [pitStopMinutes, setPitStopMinutes] = useState("0");
  const [mode, setMode] = useState<StintMode>("focus");
  const [focus, setFocus] = useState<Focus>("good");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [accomplishment, setAccomplishment] = useState("");
  const [accRating, setAccRating] = useState<AccomplishmentRating | undefined>(undefined);
  const [label, setLabel] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) return;

    const studyMins = Math.max(1, parseInt(studyMinutes, 10) || 30);
    const pitMins = Math.max(0, parseInt(pitStopMinutes, 10) || 0);

    const startDateTime = new Date(`${date}T${time}:00`);
    const endDateTime = new Date(startDateTime.getTime() + (studyMins + pitMins) * 60 * 1000);

    onSave({
      subjectId,
      taskId: taskId || undefined,
      mode,
      source: "retrospective",
      startedAt: startDateTime.toISOString(),
      endedAt: endDateTime.toISOString(),
      studyMinutes: studyMins,
      pitStopMinutes: pitMins,
      plannedMinutes: studyMins,
      focus,
      difficulty,
      accomplishment: accomplishment.trim() || undefined,
      accomplishmentRating: accRating,
      label: label.trim() || undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        id="retrospective-modal"
        className="w-full max-w-md bg-surface border border-line rounded-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line shrink-0">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Log Past Study
            </h3>
            <p className="text-xs text-ink-faint mt-0.5">Record completed study history</p>
          </div>
          <button
            onClick={onClose}
            className="text-ink-faint hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Subject & Task */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Subject *
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              >
                {activeSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Linked Task (Optional)
              </label>
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              >
                <option value="">-- No specific task --</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Date Completed
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Start Time
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
          </div>

          {/* Durations */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Study Time (min) *
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={studyMinutes}
                onChange={(e) => setStudyMinutes(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Pit Stop Time (min)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={pitStopMinutes}
                onChange={(e) => setPitStopMinutes(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
          </div>

          {/* Mode */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Stint Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "focus", label: "Focus" },
                { id: "pomodoro", label: "Pomodoro" },
                { id: "practice-test", label: "Practice Test" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id as StintMode)}
                  className={`py-1.5 text-xs rounded border transition-colors ${
                    mode === m.id
                      ? "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                      : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Focus & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Focus Rating
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(["poor", "okay", "good", "excellent"] as Focus[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFocus(f)}
                    className={`py-1 text-xs capitalize rounded border transition-colors ${
                      focus === f
                        ? "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                        : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Difficulty
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(["easy", "normal", "hard"] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-1 text-xs capitalize rounded border transition-colors ${
                      difficulty === d
                        ? "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                        : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-muted block">How much of the goal did you finish? <span className="text-ink-faint">(optional)</span></label>
            <div className="grid grid-cols-4 gap-2">
              {([1, 2, 3, 4] as AccomplishmentRating[]).map((r) => (
                <button key={r} type="button" onClick={() => setAccRating(accRating === r ? undefined : r)}
                  className={`py-1.5 text-xs rounded border transition-colors ${accRating === r ? "bg-[var(--accent-color)] text-white border-[var(--accent-color)] font-medium" : "bg-surface-raised border-line text-ink-muted hover:text-ink"}`}>
                  {["Little", "Some", "Most", "All"][r - 1]}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Notes & Progress Summary
            </label>
            <textarea
              rows={2}
              placeholder="What did you accomplish or review?"
              value={accomplishment}
              onChange={(e) => setAccomplishment(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-1.5 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors resize-none"
            />
          </div>

          {/* Label */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Stint Tag / Note (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Library study, Textbook exercises"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-1.5 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors"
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
              className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white font-medium text-xs rounded transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Save Stint</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
