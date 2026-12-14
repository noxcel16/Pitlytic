import React, { useState, useEffect, useRef } from "react";
import { countdownState, milestoneKey } from "../engine/countdown";
import { playAlarm } from "../services/alarm";
import { ActiveStint, Subject, Task, Focus, Difficulty, AccomplishmentRating } from "../types";
import {
  calculateActiveStintTimes,
  formatTimerDigits,
} from "../services/stintService";
import {
  Play,
  Pause,
  CheckCircle2,
  X,
  Coffee,
  Clock,
  Check,
} from "lucide-react";

interface LiveTimerProps {
  activeStint: ActiveStint;
  subject?: Subject;
  task?: Task;
  onUpdateActiveStint: (updated: ActiveStint) => void;
  onCompleteStint: (stintData: any, shouldCompleteTask?: boolean) => void;
  onCancelStint: () => void;
}

export const LiveTimer: React.FC<LiveTimerProps> = ({
  activeStint,
  subject,
  task,
  onUpdateActiveStint,
  onCompleteStint,
  onCancelStint,
}) => {
  const [, setTick] = useState<number>(0);
  const [alert, setAlert] = useState<string | null>(null);
  // Milestones already handled. Seeded on mount, so a reload never re-fires an old alarm.
  const [initialKey] = useState<string | null>(() => milestoneKey(activeStint));
  const lastKey = useRef<string | null>(initialKey);
  const [showDebrief, setShowDebrief] = useState<boolean>(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState<boolean>(false);

  // Debrief form state
  const [focus, setFocus] = useState<Focus>("good");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [accomplishment, setAccomplishment] = useState<string>("");
  const [accRating, setAccRating] = useState<AccomplishmentRating | undefined>(undefined);
  const [markTaskDone, setMarkTaskDone] = useState<boolean>(false);

  // 1-second interval update
  useEffect(() => {
    const interval = setInterval(() => {
      setTick((t) => t + 1);
      const key = milestoneKey(activeStint);
      if (key && key !== lastKey.current) {
        lastKey.current = key;
        playAlarm();
        if (key.startsWith("work:")) setAlert("Pomodoro done. Time for a 5-minute break.");
        else if (key.startsWith("break:")) setAlert("Break over. Back to work.");
        else if (key.startsWith("test-end:")) setAlert("Time is up. Put your pen down.");
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [activeStint]);

  const countdown = countdownState(activeStint);

  const times = calculateActiveStintTimes(activeStint);

  const formatTime = (ms: number): string => {
    const { minutes, seconds, hours } = formatTimerDigits(ms);
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  // Toggle Break / Pause
  const handleToggleBreak = () => {
    const now = new Date().toISOString();
    if (times.isInPit) {
      // End break, resume study
      const pitStartTime = activeStint.pitStartedAt
        ? new Date(activeStint.pitStartedAt).getTime()
        : Date.now();
      const currentPitDuration = Math.max(0, Date.now() - pitStartTime);

      const updated: ActiveStint = {
        ...activeStint,
        pitStartedAt: undefined,
        accumulatedPitMs: (activeStint.accumulatedPitMs || 0) + currentPitDuration,
      };
      onUpdateActiveStint(updated);
    } else {
      // Start break
      const updated: ActiveStint = {
        ...activeStint,
        pitStartedAt: now,
      };
      onUpdateActiveStint(updated);
    }
  };

  // Trigger Finish Session
  const handleTriggerFinish = () => {
    if (activeStint.pitStartedAt) {
      const pitStartTime = new Date(activeStint.pitStartedAt).getTime();
      const currentPitDuration = Math.max(0, Date.now() - pitStartTime);
      onUpdateActiveStint({
        ...activeStint,
        pitStartedAt: undefined,
        accumulatedPitMs: (activeStint.accumulatedPitMs || 0) + currentPitDuration,
      });
    }

    setShowDebrief(true);
  };

  const handleFinalizeDebrief = (e: React.FormEvent) => {
    e.preventDefault();

    const currentTimes = calculateActiveStintTimes(activeStint);
    const totalStudyMins = Math.max(1, Math.round(currentTimes.elapsedStudyMs / (1000 * 60)));
    const totalPitMins = Math.round(currentTimes.elapsedPitMs / (1000 * 60));

    onCompleteStint(
      {
        subjectId: activeStint.subjectId,
        taskId: activeStint.taskId,
        mode: activeStint.mode,
        source: "live",
        startedAt: activeStint.startedAt,
        endedAt: new Date().toISOString(),
        studyMinutes: totalStudyMins,
        pitStopMinutes: totalPitMins,
        plannedMinutes: activeStint.plannedMinutes,
        focus,
        difficulty,
        accomplishment: accomplishment.trim() || undefined,
        accomplishmentRating: accRating,
        label: activeStint.label,
      },
      task ? markTaskDone : false
    );
  };

  // Planned progress
  const plannedMs = (activeStint.plannedMinutes || 45) * 60 * 1000;
  const progressPercent = Math.min(100, Math.round((times.elapsedStudyMs / plannedMs) * 100));

  return (
    <div id="live-timer-view" className="max-w-md mx-auto py-4">
      <div className="bg-surface border border-line rounded-lg p-6 sm:p-8 space-y-6 text-center shadow-lg">
        {/* Top Status & Controls */}
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                times.isInPit ? "bg-amber-400" : "bg-emerald-400 animate-pulse"
              }`}
            />
            <span className="font-medium text-ink-muted">
              {times.isInPit ? "Pit Stop in progress" : "Stint active"}
            </span>
          </div>

          <button
            onClick={() => setShowCancelConfirm(true)}
            className="text-ink-faint hover:text-ink-muted p-1 transition-colors"
            title="Cancel stint"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subject & Task */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: subject?.color || "#dc2626" }}
            />
            <span>{subject?.name || "General Study"}</span>
            {activeStint.label && (
              <span className="text-ink-faint">· {activeStint.label}</span>
            )}
          </div>

          {task && (
            <p className="text-sm font-semibold text-ink truncate px-4">
              {task.title}
            </p>
          )}
        </div>

        {/* Timer Display */}
        <div className="py-3 select-none">
          <div
            className={`text-6xl sm:text-7xl font-mono font-semibold tracking-tight ${
              times.isInPit ? "text-amber-400" : "text-white"
            }`}
          >
            {formatTime(times.elapsedStudyMs)}
          </div>
          <p className="text-xs text-ink-faint mt-2">
            {times.isInPit ? "Timer paused during pit stop" : "Elapsed study time"}
          </p>
        </div>

        {/* Break Duration (if any) */}
        {times.elapsedPitMs > 0 && (
          <div className="inline-flex items-center gap-1.5 text-xs text-amber-400/90 font-mono">
            <Coffee className="w-3.5 h-3.5 text-amber-400" />
            <span>Pit Stop time: {formatTime(times.elapsedPitMs)}</span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between text-xs text-ink-faint">
            <span>Target: {activeStint.plannedMinutes || 45} min</span>
            <span className="font-mono">{progressPercent}%</span>
          </div>
          <div className="w-full h-1 bg-surface-raised rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--accent-color)] rounded-full transition-all duration-500"
              style={{
                width: `${progressPercent}%`,
              }}
            />
          </div>
        </div>

        {/* Pomodoro / practice-test countdown */}
        {countdown.kind !== "none" && (
          <div className="rounded border border-line bg-surface-raised p-3 space-y-1">
            <p className="text-[11px] uppercase tracking-wide text-ink-faint">{countdown.label}</p>
            <p className="font-mono text-2xl text-ink">
              {formatTime(countdown.overMs > 0 ? countdown.overMs : countdown.remainingMs)}
              {countdown.overMs > 0 && <span className="text-xs text-amber-400 ml-2">over</span>}
            </p>
          </div>
        )}

        {/* Alert from a milestone */}
        {alert && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded border border-[var(--accent-color)] bg-surface-raised px-3 py-2 text-xs text-ink">
            <span>{alert}</span>
            <button type="button" onClick={() => setAlert(null)} className="text-ink-muted hover:text-ink">Dismiss</button>
          </div>
        )}

        {/* Primary Controls */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            onClick={handleToggleBreak}
            className={`py-2.5 px-4 rounded text-xs font-medium flex items-center justify-center gap-2 border transition-colors ${
              times.isInPit
                ? "bg-surface-raised hover:bg-surface-raised text-emerald-400 border-emerald-500/30"
                : "bg-surface-raised hover:bg-surface-raised text-ink-muted border-line-strong"
            }`}
          >
            {times.isInPit ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Resume Stint
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pit Stop
              </>
            )}
          </button>

          <button
            onClick={handleTriggerFinish}
            className="py-2.5 px-4 bg-[var(--accent-color)] text-white rounded text-xs font-medium flex items-center justify-center gap-2 transition-colors shadow-sm hover:opacity-90"
          >
            <Check className="w-3.5 h-3.5" />
            End Stint
          </button>
        </div>

        {/* Explicit Cancel / Discard Stint Control */}
        <div className="pt-2 border-t border-line flex items-center justify-center">
          <button
            type="button"
            onClick={() => setShowCancelConfirm(true)}
            className="text-xs text-ink-faint hover:text-red-400 transition-colors py-1 px-3 rounded hover:bg-surface-raised flex items-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel / Discard Stint</span>
          </button>
        </div>
      </div>

      {/* Confirmation to Cancel */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface border border-line rounded-lg p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-semibold text-ink">
              Discard this stint?
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              This will stop the timer and discard elapsed time without saving it to your study history.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
              >
                Keep Studying
              </button>
              <button
                onClick={onCancelStint}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded transition-colors"
              >
                Discard Stint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Debrief Modal */}
      {showDebrief && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-line rounded-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">
                Stint Summary
              </h3>
              <button
                onClick={() => setShowDebrief(false)}
                className="text-ink-faint hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFinalizeDebrief} className="p-5 space-y-4">
              {/* Recorded Metrics */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-surface-raised rounded border border-line text-center">
                <div>
                  <span className="text-xs text-ink-faint block">Study Time</span>
                  <span className="text-lg font-semibold text-ink">
                    {Math.max(1, Math.round(times.elapsedStudyMs / (1000 * 60)))} min
                  </span>
                </div>
                <div>
                  <span className="text-xs text-ink-faint block">Pit Stop Time</span>
                  <span className="text-lg font-semibold text-ink-muted">
                    {Math.round(times.elapsedPitMs / (1000 * 60))} min
                  </span>
                </div>
              </div>

              {/* Focus Rating */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-muted block">
                  Focus Rating
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(["poor", "okay", "good", "excellent"] as Focus[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFocus(f)}
                      className={`py-1.5 text-xs capitalize rounded border transition-colors ${
                        focus === f
                          ? "bg-[var(--accent-color)] text-white border-[var(--accent-color)] font-medium"
                          : "bg-surface-raised border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-muted block">
                  Material Difficulty
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["easy", "normal", "hard"] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-1.5 text-xs capitalize rounded border transition-colors ${
                        difficulty === d
                          ? "bg-surface-raised text-white border-slate-600 font-medium"
                          : "bg-surface-raised border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accomplishment Rating */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-muted block">
                  How much of the goal did you finish? <span className="text-ink-faint">(optional)</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as AccomplishmentRating[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAccRating(accRating === r ? undefined : r)}
                      className={`py-1.5 text-xs rounded border transition-colors ${
                        accRating === r
                          ? "bg-[var(--accent-color)] text-white border-[var(--accent-color)] font-medium"
                          : "bg-surface-raised border-line text-ink-muted hover:text-ink"
                      }`}
                    >
                      {["Little", "Some", "Most", "All"][r - 1]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accomplishment Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink-muted block">
                  Notes & Accomplishments
                </label>
                <textarea
                  rows={2}
                  placeholder="Key concepts reviewed, practice questions solved..."
                  value={accomplishment}
                  onChange={(e) => setAccomplishment(e.target.value)}
                  className="w-full bg-surface-raised border border-line rounded p-2.5 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors resize-none"
                />
              </div>

              {/* Mark Task Done Checkbox */}
              {task && (
                <label className="flex items-center gap-2 p-2.5 rounded bg-surface-raised border border-line cursor-pointer hover:border-slate-700 transition-colors">
                  <input
                    type="checkbox"
                    checked={markTaskDone}
                    onChange={(e) => setMarkTaskDone(e.target.checked)}
                    className="w-4 h-4 rounded text-[var(--accent-color)] focus:ring-0 bg-slate-900 border-slate-700"
                  />
                  <div className="text-xs">
                    <span className="text-ink font-medium">
                      Mark task as completed
                    </span>
                    <span className="text-ink-faint block truncate max-w-[280px]">
                      {task.title}
                    </span>
                  </div>
                </label>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowDebrief(false)}
                  className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white text-xs font-medium rounded transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Save to History
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
