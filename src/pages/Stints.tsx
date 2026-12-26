import React, { useState } from "react";
import { AppData } from "../types";
import { LiveTimer } from "../components/LiveTimer";
import { Play, History, Trash2, Clock } from "lucide-react";
import { formatMinutes } from "../services/format";

interface StintsProps {
  data: AppData;
  onUpdateActiveStint: (updated: any) => void;
  onCompleteStint: (stintData: any, shouldCompleteTask?: boolean) => void;
  onCancelStint: () => void;
  onDeleteStint: (stintId: string) => void;
  onOpenStintSetup: () => void;
  onOpenRetrospective: () => void;
}

export const Stints: React.FC<StintsProps> = ({
  data,
  onUpdateActiveStint,
  onCompleteStint,
  onCancelStint,
  onDeleteStint,
  onOpenStintSetup,
  onOpenRetrospective,
}) => {
  const { stints, subjects, tasks, activeStint } = data;
  const [filterSubjectId, setFilterSubjectId] = useState<string>("all");
  const [filterMode, setFilterMode] = useState<string>("all");
  const [stintToDelete, setStintToDelete] = useState<any | null>(null);

  const activeSubject = activeStint
    ? subjects.find((s) => s.id === activeStint.subjectId)
    : undefined;

  const activeTask = activeStint?.taskId
    ? tasks.find((t) => t.id === activeStint.taskId)
    : undefined;

  // Filter stints
  const filteredStints = stints.filter((s) => {
    if (filterSubjectId !== "all" && s.subjectId !== filterSubjectId) return false;
    if (filterMode !== "all" && s.mode !== filterMode) return false;
    return true;
  });

  // Sort newest first
  filteredStints.sort(
    (a, b) => new Date(b.startedAt || 0).getTime() - new Date(a.startedAt || 0).getTime()
  );

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">
            Stints
          </h1>
          <p className="text-sm text-ink-faint mt-0.5">
            Focus timer and study history.
          </p>
        </div>

        {!activeStint && (
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenRetrospective}
              className="px-3 py-1.5 bg-[#0e1219] hover:bg-surface-raised text-ink-muted hover:text-white rounded text-xs border border-line-strong transition-colors flex items-center gap-1.5"
            >
              <History className="w-3.5 h-3.5 text-ink-muted" />
              <span>Log Past Study</span>
            </button>
            <button
              onClick={onOpenStintSetup}
              className="px-4 py-1.5 bg-[var(--accent-color)] text-white rounded text-xs font-medium transition-opacity flex items-center gap-1.5 shadow-sm hover:opacity-90"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start New Stint</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Live Timer (if running) */}
      {activeStint && (
        <div className="py-2">
          <LiveTimer
            activeStint={activeStint}
            subject={activeSubject}
            task={activeTask}
            onUpdateActiveStint={onUpdateActiveStint}
            onCompleteStint={onCompleteStint}
            onCancelStint={onCancelStint}
          />
        </div>
      )}

      {/* Session History Section */}
      <div className="space-y-4 pt-4 border-t border-line">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-[11px] font-mono tracking-wider uppercase text-ink-muted font-semibold">
            History ({filteredStints.length})
          </span>

          <div className="flex items-center gap-2">
            <select
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="bg-canvas border border-line rounded px-2.5 py-1 text-xs text-ink-muted focus:outline-none focus:border-[var(--accent-color)]"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="bg-canvas border border-line rounded px-2.5 py-1 text-xs text-ink-muted focus:outline-none focus:border-[var(--accent-color)]"
            >
              <option value="all">All Modes</option>
              <option value="focus">Focus</option>
              <option value="pomodoro">Pomodoro</option>
              <option value="practice-test">Practice Test</option>
            </select>
          </div>
        </div>

        {/* History List */}
        {filteredStints.length === 0 ? (
          <div className="py-14 text-center text-ink-faint text-sm">
            No stints recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#151922]">
            {filteredStints.map((stint) => {
              const subject = subjects.find((s) => s.id === stint.subjectId);
              const linkedTask = stint.taskId
                ? tasks.find((t) => t.id === stint.taskId)
                : undefined;
              const dateStr = stint.startedAt
                ? new Date(stint.startedAt).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })
                : "Unknown date";
              const timeStr = stint.startedAt
                ? new Date(stint.startedAt).toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "--:--";

              return (
                <div
                  key={stint.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  {/* Left: Info */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted font-medium">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: subject?.color || "#dc2626" }}
                        />
                        <span>{subject?.name || "General"}</span>
                      </span>

                      <span className="text-ink-faint text-xs">·</span>
                      <span className="text-xs text-ink-faint capitalize">
                        {stint.mode}
                      </span>

                      <span className="text-ink-faint text-xs">·</span>
                      <span className="text-xs text-ink-faint">
                        {dateStr} at {timeStr}
                      </span>
                    </div>

                    {/* Linked Task or Notes */}
                    {linkedTask ? (
                      <p className="text-sm font-medium text-ink">
                        {linkedTask.title}
                      </p>
                    ) : stint.label ? (
                      <p className="text-sm text-ink">
                        {stint.label}
                      </p>
                    ) : null}

                    {stint.accomplishment && (
                      <p className="text-xs text-ink-muted line-clamp-2">
                        {stint.accomplishment}
                      </p>
                    )}
                  </div>

                  {/* Right: Duration & Actions */}
                  <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-semibold text-ink">
                        {formatMinutes(stint.studyMinutes)}
                      </div>
                      <div className="text-xs text-ink-faint">
                        {stint.pitStopMinutes > 0 && (
                          <span>{stint.pitStopMinutes}m break · </span>
                        )}
                        {stint.focus && (
                          <span className="capitalize">{stint.focus} focus</span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => setStintToDelete(stint)}
                      className="p-1.5 text-ink-faint hover:text-red-400 transition-colors"
                      title="Delete Session"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Stint Confirmation Modal */}
      {stintToDelete && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface border border-line rounded-lg p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-semibold text-ink">
              Delete Study Session?
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Delete this {formatMinutes(stintToDelete.studyMinutes)} study session from history? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStintToDelete(null)}
                className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStint(stintToDelete.id);
                  setStintToDelete(null);
                }}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded transition-colors"
              >
                Delete Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
