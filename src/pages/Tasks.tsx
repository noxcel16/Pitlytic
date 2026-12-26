import { localDateKey } from "../engine/time";
import { formatMinutesShort } from "../services/format";
import React, { useState } from "react";
import { Subject, Task, Priority } from "../types";
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Play,
  Trash2,
  Edit2,
  Clock,
  Calendar,
} from "lucide-react";

interface TasksProps {
  tasks: Task[];
  subjects: Subject[];
  onSaveTask: (task: Omit<Task, "id" | "createdAt"> & { id?: string }) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTaskStatus: (taskId: string) => void;
  onStartStintForTask: (task: Task) => void;
  onOpenNewTask: () => void;
  onEditTask: (task: Task) => void;
}

export const Tasks: React.FC<TasksProps> = ({
  tasks,
  subjects,
  onDeleteTask,
  onToggleTaskStatus,
  onStartStintForTask,
  onOpenNewTask,
  onEditTask,
}) => {
  const [filterTab, setFilterTab] = useState<"all" | "today" | "upcoming" | "done">("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const now = new Date();
  const todayStr = localDateKey(now.getTime());

  // Filter tasks
  const filteredTasks = tasks.filter((task) => {
    if (selectedSubjectId !== "all" && task.subjectId !== selectedSubjectId) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = task.title.toLowerCase().includes(q);
      const matchNotes = task.notes?.toLowerCase().includes(q);
      if (!matchTitle && !matchNotes) return false;
    }

    if (filterTab === "done") {
      return task.status === "done";
    }

    if (filterTab === "today") {
      return task.status !== "done" && task.dueDate && task.dueDate.slice(0, 10) === todayStr;
    }

    if (filterTab === "upcoming") {
      return (
        task.status !== "done" &&
        task.dueDate &&
        task.dueDate.slice(0, 10) > todayStr
      );
    }

    return true;
  });

  // Sort by priority, then due date
  const priorityWeight: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
  filteredTasks.sort((a, b) => {
    if (a.status === "done" && b.status !== "done") return 1;
    if (a.status !== "done" && b.status === "done") return -1;
    const pDiff = (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
    if (pDiff !== 0) return pDiff;
    if (a.dueDate && b.dueDate) {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    return 0;
  });

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">
            Tasks
          </h1>
          <p className="text-sm text-ink-faint mt-0.5">
            Organize assignments and study deadlines.
          </p>
        </div>

        <button
          onClick={onOpenNewTask}
          className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white rounded text-xs font-medium transition-colors inline-flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          New Task
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {/* Navigation Filter Tabs */}
        <div className="flex items-center gap-1">
          {[
            { id: "all", label: "All", count: tasks.length },
            { id: "today", label: "Today", count: tasks.filter((t) => t.status !== "done" && t.dueDate?.slice(0, 10) === todayStr).length },
            { id: "upcoming", label: "Upcoming", count: tasks.filter((t) => t.status !== "done" && t.dueDate && t.dueDate.slice(0, 10) > todayStr).length },
            { id: "done", label: "Completed", count: tasks.filter((t) => t.status === "done").length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id as any)}
              className={`px-3 py-1.5 rounded text-xs transition-colors flex items-center gap-1.5 ${
                filterTab === tab.id
                  ? "bg-surface-raised text-white font-medium"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] text-ink-faint font-mono">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Subject Dropdown */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Search className="w-3.5 h-3.5 text-ink-faint absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-canvas border border-line rounded pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            />
          </div>

          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="bg-canvas border border-line rounded px-2.5 py-1.5 text-xs text-ink-muted focus:outline-none focus:border-[var(--accent-color)] shrink-0 transition-colors"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.archived ? "(Archived)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="py-16 text-center text-ink-faint space-y-3">
          <p className="text-sm">
            {searchQuery || selectedSubjectId !== "all"
              ? "No tasks matched current filters."
              : "No tasks created yet."}
          </p>
          <button
            onClick={onOpenNewTask}
            className="px-3.5 py-1.5 bg-surface-raised hover:bg-[#181e2b] text-ink-muted rounded text-xs border border-line-strong transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3 h-3" />
            Add Task
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#151922]">
          {filteredTasks.map((task) => {
            const subject = subjects.find((s) => s.id === task.subjectId);
            const isDone = task.status === "done";
            const isOverdue =
              !isDone &&
              task.dueDate &&
              new Date(task.dueDate).getTime() < new Date().setHours(0, 0, 0, 0);

            return (
              <div
                key={task.id}
                className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group transition-opacity ${
                  isDone ? "opacity-40" : ""
                }`}
              >
                {/* Left: Checkbox & Details */}
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    onClick={() => onToggleTaskStatus(task.id)}
                    className="mt-0.5 text-ink-faint hover:text-ink-muted transition-colors shrink-0"
                    title={isDone ? "Mark as incomplete" : "Mark as completed"}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Circle className="w-4 h-4 text-ink-faint hover:text-ink-muted" />
                    )}
                  </button>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Subject */}
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: subject?.color || "#dc2626" }}
                        />
                        <span>{subject?.name || "General"}</span>
                      </span>

                      {/* Priority (if high or low) */}
                      {task.priority !== "medium" && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded font-mono uppercase ${
                            task.priority === "high"
                              ? "bg-red-950/40 text-red-400 border border-red-900/30"
                              : "text-ink-faint"
                          }`}
                        >
                          {task.priority}
                        </span>
                      )}

                      {/* Due Date */}
                      {task.dueDate && (
                        <span
                          className={`text-xs flex items-center gap-1 ${
                            isOverdue ? "text-[var(--accent-color)] font-medium" : "text-ink-faint"
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{task.dueDate.slice(0, 10)}</span>
                          {isOverdue && <span className="text-[10px] uppercase font-mono">(Overdue)</span>}
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <p
                      className={`text-sm font-medium ${
                        isDone ? "line-through text-ink-faint" : "text-ink"
                      }`}
                    >
                      {task.title}
                    </p>

                    {/* Notes preview */}
                    {task.notes && (
                      <p className="text-xs text-ink-faint line-clamp-1">
                        {task.notes}
                      </p>
                    )}

                    {/* Time estimate / logged */}
                    <div className="flex items-center gap-3 text-xs text-ink-faint">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-ink-faint" />
                        {task.estimatedMinutes}m est
                      </span>
                      {task.actualMinutes > 0 && (
                        <span>· {formatMinutesShort(task.actualMinutes)} studied</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {!isDone && (
                    <button
                      onClick={() => onStartStintForTask(task)}
                      className="px-3 py-1 bg-surface-raised hover:bg-[var(--accent-color)] text-ink-muted hover:text-white rounded text-xs font-medium border border-line-strong hover:border-[var(--accent-color)] transition-colors flex items-center gap-1.5"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Start</span>
                    </button>
                  )}

                  <button
                    onClick={() => onEditTask(task)}
                    className="p-1.5 text-ink-faint hover:text-ink-muted transition-colors"
                    title="Edit Task"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      if (confirm(`Delete task "${task.title}"?`)) {
                        onDeleteTask(task.id);
                      }
                    }}
                    className="p-1.5 text-ink-faint hover:text-red-400 transition-colors"
                    title="Delete Task"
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
  );
};
