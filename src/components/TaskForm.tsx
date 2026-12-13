import { localDateKey } from "../engine/time";
import React, { useState } from "react";
import { Subject, Task, Priority, TaskStatus } from "../types";
import { X } from "lucide-react";

interface TaskFormProps {
  subjects: Subject[];
  initialTask?: Task | null;
  editingTask?: Task | null;
  defaultSubjectId?: string;
  onSave: (task: Omit<Task, "id" | "createdAt"> & { id?: string }) => void;
  onClose: () => void;
}

export const TaskForm: React.FC<TaskFormProps> = ({
  subjects,
  initialTask,
  editingTask,
  defaultSubjectId,
  onSave,
  onClose,
}) => {
  const currentTask = editingTask || initialTask;
  const activeSubjects = subjects.filter((s) => !s.archived);
  const availableSubjects = currentTask ? subjects : activeSubjects;

  const [title, setTitle] = useState(currentTask?.title || "");
  const [subjectId, setSubjectId] = useState(
    currentTask?.subjectId || defaultSubjectId || activeSubjects[0]?.id || ""
  );
  const [priority, setPriority] = useState<Priority>(currentTask?.priority || "medium");
  const [dueDate, setDueDate] = useState(
    currentTask?.dueDate ? currentTask.dueDate.slice(0, 10) : localDateKey(Date.now())
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    currentTask?.estimatedMinutes?.toString() || "45"
  );
  const [status, setStatus] = useState<TaskStatus>(currentTask?.status || "todo");
  const [notes, setNotes] = useState(currentTask?.notes || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subjectId) return;

    onSave({
      id: currentTask?.id,
      title: title.trim(),
      subjectId,
      priority,
      dueDate: dueDate || localDateKey(Date.now()),
      estimatedMinutes: Math.max(5, parseInt(estimatedMinutes, 10) || 30),
      actualMinutes: currentTask?.actualMinutes || 0,
      status,
      notes: notes.trim(),
      completedAt:
        status === "done"
          ? currentTask?.completedAt || new Date().toISOString()
          : undefined,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        id="task-form-modal"
        className="w-full max-w-md bg-surface border border-line rounded-lg shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h3 className="text-sm font-semibold text-ink">
            {currentTask ? "Edit Task" : "New Task"}
          </h3>
          <button
            onClick={onClose}
            className="text-ink-faint hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Title */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Task Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Chapter 4 Thermodynamics Problem Set"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            />
          </div>

          {/* Subject & Priority Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Subject *
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              >
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.archived ? "(Archived)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          {/* Due Date & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Est. Duration (Min)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)] transition-colors"
              />
            </div>
          </div>

          {/* Status (if editing) */}
          {currentTask && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-muted block">
                Status
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["todo", "in-progress", "done"] as TaskStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`py-1.5 text-xs rounded border transition-colors ${
                      status === st
                        ? st === "done"
                          ? "bg-[#0d1c14] border-emerald-600 text-emerald-400 font-medium"
                          : "bg-surface-raised border-[var(--accent-color)] text-white font-medium"
                        : "bg-surface-raised border-line text-ink-muted hover:border-slate-700"
                    }`}
                  >
                    {st === "todo" ? "To-Do" : st === "in-progress" ? "In Progress" : "Done"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-muted block">
              Notes (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Key concepts, page numbers, instructions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors resize-none"
            />
          </div>

          {/* Buttons */}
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
              className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white text-xs font-medium rounded transition-colors shadow-sm"
            >
              {currentTask ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
