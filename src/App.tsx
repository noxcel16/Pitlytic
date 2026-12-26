import { getDataSource, setDataSource } from "./services/storage";
import { localDateKey } from "./engine/time";
import React, { useState, useEffect, useCallback } from "react";
import {
  AppData,
  Task,
  Stint,
  Subject,
  ActiveStint,
  Campaign,
  Settings as SettingsType,
} from "./types";
import {
  loadAppData,
  saveAppData,
  saveActiveStint,
  resetToCleanSlate,
} from "./services/storage";
import { Navigation, NavTab } from "./components/Navigation";
import { TaskForm } from "./components/TaskForm";
import { StintSetup } from "./components/StintSetup";
import { RetrospectiveLogModal } from "./components/RetrospectiveLogModal";
import { StartGantryModal } from "./components/StartGantryModal";
import { getAccentTheme } from "./services/theme";

// Pages
import { Home } from "./pages/Home";
import { Telemetry } from "./pages/Telemetry";
import { appendEvents, stintStartedEvent, stintPausedEvent, stintResumedEvent, stintCompletedEvent, stintCancelledEvent, experimentStartedEvent, experimentCompletedEvent } from "./engine/events";
import type { Experiment, TelemetryEvent } from "./types";
import { Tasks } from "./pages/Tasks";
import { Stints } from "./pages/Stints";
import { Championship } from "./pages/Championship";
import { SettingsPage } from "./pages/Settings";

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [currentTab, setCurrentTab] = useState<NavTab>("home");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Modal Dialogs
  const [isStintSetupOpen, setIsStintSetupOpen] = useState(false);
  const [preselectedTask, setPreselectedTask] = useState<Task | undefined>(undefined);
  const [isRetrospectiveOpen, setIsRetrospectiveOpen] = useState(false);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | undefined>(undefined);
  const [isGantryOpen, setIsGantryOpen] = useState(false);
  const [pendingStintConfig, setPendingStintConfig] = useState<{
    subjectId: string;
    taskId?: string;
    mode: "focus" | "sprint" | "deep";
    plannedMinutes: number;
    label?: string;
  } | null>(null);

  // Sync to localStorage whenever data changes
  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData(prev => {
      const next = updater(prev);
      saveAppData(next);
      return next;
    });
  }, []);

  // Session lock: while a session runs, only the Sessions screen is reachable.
  const navigate = (tab: NavTab) => {
    if (data.activeStint && tab !== "stints") return;
    setCurrentTab(tab);
  };
  useEffect(() => {
    if (data.activeStint && currentTab !== "stints") setCurrentTab("stints");
  }, [data.activeStint, currentTab]);

  // Handle active stint state updates
  const handleUpdateActiveStint = (updated: ActiveStint) => {
    saveActiveStint(updated);
    const prevActive = data.activeStint;
    const nowMs = Date.now();
    const newEvents = [] as ReturnType<typeof stintPausedEvent>[];
    if (prevActive && prevActive.id === updated.id) {
      if (!prevActive.pitStartedAt && updated.pitStartedAt) newEvents.push(stintPausedEvent(updated, Date.parse(updated.pitStartedAt)));
      if (prevActive.pitStartedAt && !updated.pitStartedAt) newEvents.push(stintResumedEvent(updated, nowMs));
    }
    updateData(prev => ({
      ...prev,
      activeStint: updated,
      events: newEvents.length ? appendEvents(prev.events, newEvents) : prev.events,
    }));
  };

  // Actually start and commit the active live stint
  const executeStartLiveStint = (stintConfig: {
    subjectId: string;
    taskId?: string;
    mode: any;
    plannedMinutes: number;
    workMinutes?: number;
    breakMinutes?: number;
    label?: string;
  }) => {
    const newActiveStint: ActiveStint = {
      id: `active-${Date.now()}`,
      subjectId: stintConfig.subjectId,
      taskId: stintConfig.taskId,
      mode: stintConfig.mode,
      source: "live",
      plannedMinutes: stintConfig.plannedMinutes,
      workMinutes: stintConfig.workMinutes,
      breakMinutes: stintConfig.breakMinutes,
      startedAt: new Date().toISOString(),
      label: stintConfig.label,
      accumulatedPitMs: 0,
    };

    saveActiveStint(newActiveStint);
    updateData(prev => ({
      ...prev,
      activeStint: newActiveStint,
      events: appendEvents(prev.events, [stintStartedEvent(newActiveStint)]),
    }));

    setCurrentTab("stints");
    setIsStintSetupOpen(false);
    setPreselectedTask(undefined);
    setIsGantryOpen(false);
    setPendingStintConfig(null);
  };

  // Handle start live stint (routes through 5-Red-Light Launch Gantry if enabled)
  const handleStartLiveStint = (stintConfig: {
    subjectId: string;
    taskId?: string;
    mode: any;
    plannedMinutes: number;
    label?: string;
  }) => {
    if (data.settings.startCountdownEnabled !== false) {
      setPendingStintConfig(stintConfig);
      setIsStintSetupOpen(false);
      setIsGantryOpen(true);
    } else {
      executeStartLiveStint(stintConfig);
    }
  };

  // Handle complete live stint
  const handleCompleteStint = (
    stintData: Omit<Stint, "id" | "createdAt">,
    shouldCompleteTask?: boolean
  ) => {
    const nowMs = Date.now();
    const sessionId = data.activeStint?.id;
    const newStint: Stint = {
      ...stintData,
      id: `stint-${nowMs}`,
      sessionId,
      createdAt: new Date().toISOString(),
    };

    updateData(prev => {
      // Update tasks if user opted to mark the objective done
      const updatedTasks = prev.tasks.map(task => {
        if (task.id === stintData.taskId) {
          return {
            ...task,
            actualMinutes: (task.actualMinutes || 0) + stintData.studyMinutes,
            status: shouldCompleteTask ? "done" : task.status,
            completedAt: shouldCompleteTask ? new Date().toISOString() : task.completedAt,
          };
        }
        return task;
      });

      const completedEvents = sessionId
        ? [stintCompletedEvent(sessionId, nowMs, { studyMinutes: newStint.studyMinutes, pitStopMinutes: newStint.pitStopMinutes, stintId: newStint.id })]
        : [];
      return {
        ...prev,
        stints: [newStint, ...prev.stints],
        tasks: updatedTasks,
        activeStint: null,
        events: appendEvents(prev.events, completedEvents),
      };
    });

    saveActiveStint(null);
  };

  // Handle abort/cancel live stint
  const handleCancelStint = () => {
    const a = data.activeStint;
    saveActiveStint(null);
    updateData(prev => ({
      ...prev,
      activeStint: null,
      events: a ? appendEvents(prev.events, [stintCancelledEvent(a, Date.now(), 0, a.accumulatedPitMs ? Math.round(a.accumulatedPitMs / 60000) : 0)]) : prev.events,
    }));
  };

  const handleSaveExperiment = (exp: Experiment) => {
    updateData(prev => {
      const before = prev.experiments.find(e => e.id === exp.id);
      const events = [] as TelemetryEvent[];
      const nowMs = Date.now();
      if (before?.status !== "running" && exp.status === "running") events.push(experimentStartedEvent(exp, nowMs));
      if (before?.status !== "completed" && exp.status === "completed") events.push(experimentCompletedEvent(exp, nowMs));
      const experiments = before
        ? prev.experiments.map(e => (e.id === exp.id ? exp : e))
        : [exp, ...prev.experiments];
      return { ...prev, experiments, events: appendEvents(prev.events, events) };
    });
  };

  // Handle log retrospective study
  const handleSaveRetrospective = (stintData: Omit<Stint, "id" | "createdAt">) => {
    const newStint: Stint = {
      ...stintData,
      id: `retro-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    updateData(prev => {
      // Update actual minutes for linked task if present
      const updatedTasks = prev.tasks.map(t => {
        if (t.id === stintData.taskId) {
          return {
            ...t,
            actualMinutes: (t.actualMinutes || 0) + stintData.studyMinutes,
          };
        }
        return t;
      });

      return {
        ...prev,
        stints: [newStint, ...prev.stints],
        tasks: updatedTasks,
      };
    });

    setIsRetrospectiveOpen(false);
  };

  // Handle Task CRUD
  const handleSaveTask = (taskPayload: Omit<Task, "id" | "createdAt"> & { id?: string }) => {
    updateData(prev => {
      if (taskPayload.id) {
        // Edit existing task
        const updatedTasks = prev.tasks.map(t =>
          t.id === taskPayload.id
            ? { ...t, ...taskPayload, updatedAt: new Date().toISOString() }
            : t
        );
        return { ...prev, tasks: updatedTasks };
      } else {
        // Create new task
        const newTask: Task = {
          ...taskPayload,
          id: `task-${Date.now()}`,
          createdAt: new Date().toISOString(),
          actualMinutes: 0,
        };
        return { ...prev, tasks: [newTask, ...prev.tasks] };
      }
    });

    setIsTaskFormOpen(false);
    setEditingTask(undefined);
  };

  const handleDeleteTask = (taskId: string) => {
    updateData(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
    }));
  };

  const handleToggleTaskStatus = (taskId: string) => {
    updateData(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => {
        if (t.id === taskId) {
          const isDone = t.status === "done";
          return {
            ...t,
            status: isDone ? "todo" : "done",
            completedAt: isDone ? undefined : new Date().toISOString(),
          };
        }
        return t;
      }),
    }));
  };

  // Handle Stint Deletion
  const handleDeleteStint = (stintId: string) => {
    updateData(prev => ({
      ...prev,
      stints: prev.stints.filter(s => s.id !== stintId),
    }));
  };

  // Handle Subject Management (Stable IDs - Never replace relationships!)
  const handleAddSubject = (subjectPayload: Omit<Subject, "id" | "createdAt">) => {
    const newSubj: Subject = {
      ...subjectPayload,
      id: `subj-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    updateData(prev => ({
      ...prev,
      subjects: [...prev.subjects, newSubj],
    }));
  };

  const handleUpdateSubject = (updated: Subject) => {
    updateData(prev => ({
      ...prev,
      subjects: prev.subjects.map(s => (s.id === updated.id ? updated : s)),
    }));
  };

  const handleArchiveSubject = (subjectId: string, archive: boolean) => {
    updateData(prev => ({
      ...prev,
      subjects: prev.subjects.map(s => (s.id === subjectId ? { ...s, archived: archive } : s)),
    }));
  };

  const handleDeleteSubject = (subjectId: string) => {
    // Delete only the subject definition. Tasks & stints keep their subjectId to preserve history!
    updateData(prev => ({
      ...prev,
      subjects: prev.subjects.filter(s => s.id !== subjectId),
    }));
  };

  // Handle Campaign CRUD
  const handleSaveCampaign = (campaign: Campaign) => {
    updateData(prev => {
      const exists = prev.campaigns.some(c => c.id === campaign.id);
      if (exists) {
        return {
          ...prev,
          campaigns: prev.campaigns.map(c => (c.id === campaign.id ? campaign : c)),
        };
      }
      return {
        ...prev,
        campaigns: [campaign, ...prev.campaigns],
      };
    });
  };

  const handleDeleteCampaign = (campaignId: string) => {
    updateData(prev => ({
      ...prev,
      campaigns: prev.campaigns.filter(c => c.id !== campaignId),
    }));
  };

  // Handle Settings Update
  const handleUpdateSettings = (newSettings: SettingsType) => {
    updateData(prev => ({
      ...prev,
      settings: newSettings,
    }));
  };

  // Export Data JSON
  const handleExportData = () => {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pitlytic-backup-${localDateKey(Date.now())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Import Data JSON
  const handleImportData = (file: File) => {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.tasks)) {
          saveAppData(parsed);
          setData(parsed);
        } else {
          console.error("Invalid backup format: The JSON file does not match the Pitlytic schema.");
        }
      } catch (err) {
        console.error("Failed to parse backup file:", err);
      }
    };
    reader.readAsText(file);
  };

  // Reset to Clean Slate
  const handleResetData = () => {
    const cleanData = resetToCleanSlate();
    setData(cleanData);
    setCurrentTab("home");
  };

  // Quick Action Launchers
  const handleStartStintForTask = (task: Task) => {
    setPreselectedTask(task);
    setIsStintSetupOpen(true);
  };

  const handleOpenNewTask = () => {
    setEditingTask(undefined);
    setIsTaskFormOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsTaskFormOpen(true);
  };

  // Determine atmospheric background styling - default to circuit board with solid white traces
  const bgStyle = data.settings.backgroundStyle || "circuit";
  const bgOpacity = (data.settings.backgroundIntensity ?? 100) / 100;

  // CSS Custom Property System: Dynamic accent theming
  const activeAccent = data.settings?.accent || "cyan";
  const accentTheme = getAccentTheme(activeAccent);
  const accentColor = accentTheme.primary;

  // Apply user-selected accent color to '--accent-color' on the root element
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent-color", accentColor);
    root.style.setProperty("--accent-primary", accentColor);
    root.style.setProperty("--accent-hover", accentTheme.hover);
    root.style.setProperty("--accent-light", accentTheme.light);
    root.style.setProperty("--accent-subtle", accentTheme.subtle);
    root.style.setProperty("--accent-border", accentTheme.border);
    root.style.setProperty("--accent-glow", accentTheme.glow);
  }, [accentColor, accentTheme]);

  return (
    <div
      id="app-root-container"
      style={{ "--accent-color": accentColor, "--banner-h": getDataSource() === "sample" ? "28px" : "0px" } as React.CSSProperties}
      className="min-h-screen bg-canvas text-ink font-sans flex flex-col md:flex-row relative selection:bg-accent-subtle"
    >
      {getDataSource() === "sample" && (
        <div role="status" className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center gap-3 bg-caution/90 text-canvas text-xs py-1.5 px-4">
          <span>Sample data. Your real data is safe.</span>
          <button className="underline underline-offset-2 font-medium" onClick={() => { setDataSource("real"); window.location.reload(); }}>Return to my data</button>
        </div>
      )}

      {/* Navigation Layer (Sidebar on Desktop, Topbar + Swipe Drawer on Mobile) */}
      <Navigation
        currentTab={currentTab}
        onSelectTab={navigate}
        activeStint={data.activeStint}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        onOpenStintSetup={() => setIsStintSetupOpen(true)}
        onOpenRetrospective={() => setIsRetrospectiveOpen(true)}
      />

      {/* Main Workspace Stage */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 relative z-10 max-w-7xl mx-auto w-full">
        {currentTab === "home" && (
          <Home
            data={data}
            onNavigate={navigate}
            onStartStintForTask={handleStartStintForTask}
            onOpenStintSetup={() => setIsStintSetupOpen(true)}
            onOpenRetrospective={() => setIsRetrospectiveOpen(true)}
            onOpenNewTask={handleOpenNewTask}
          />
        )}

        {currentTab === "telemetry" && (
          <Telemetry
            data={data}
            onOpenStintSetup={() => setIsStintSetupOpen(true)}
            onOpenRetrospective={() => setIsRetrospectiveOpen(true)}
            onSaveExperiment={handleSaveExperiment}
          />
        )}

        {currentTab === "tasks" && (
          <Tasks
            tasks={data.tasks}
            subjects={data.subjects}
            onSaveTask={handleSaveTask}
            onDeleteTask={handleDeleteTask}
            onToggleTaskStatus={handleToggleTaskStatus}
            onStartStintForTask={handleStartStintForTask}
            onOpenNewTask={handleOpenNewTask}
            onEditTask={handleEditTask}
          />
        )}

        {currentTab === "stints" && (
          <Stints
            data={data}
            onUpdateActiveStint={handleUpdateActiveStint}
            onCompleteStint={handleCompleteStint}
            onCancelStint={handleCancelStint}
            onDeleteStint={handleDeleteStint}
            onOpenStintSetup={() => setIsStintSetupOpen(true)}
            onOpenRetrospective={() => setIsRetrospectiveOpen(true)}
          />
        )}

        {currentTab === "championship" && (
          <Championship
            data={data}
            onSaveCampaign={handleSaveCampaign}
            onDeleteCampaign={handleDeleteCampaign}
          />
        )}

        {currentTab === "settings" && (
          <SettingsPage
            data={data}
            onUpdateSettings={handleUpdateSettings}
            onAddSubject={handleAddSubject}
            onUpdateSubject={handleUpdateSubject}
            onArchiveSubject={handleArchiveSubject}
            onDeleteSubject={handleDeleteSubject}
            onExportData={handleExportData}
            onImportData={handleImportData}
            onResetData={handleResetData}
          />
        )}
      </main>

      {/* Global Modals */}
      {/* 1. Stint Setup / Live Launcher Modal */}
      {isStintSetupOpen && (
        <StintSetup
          subjects={data.subjects}
          tasks={data.tasks}
          preselectedTask={preselectedTask}
          onStartStint={handleStartLiveStint}
          onClose={() => {
            setIsStintSetupOpen(false);
            setPreselectedTask(undefined);
          }}
        />
      )}

      {/* 2. Retrospective Past Study Logging Modal */}
      {isRetrospectiveOpen && (
        <RetrospectiveLogModal
          subjects={data.subjects}
          tasks={data.tasks}
          onSave={handleSaveRetrospective}
          onClose={() => setIsRetrospectiveOpen(false)}
        />
      )}

      {/* 3. Task Creation & Editing Modal */}
      {isTaskFormOpen && (
        <TaskForm
          subjects={data.subjects}
          editingTask={editingTask}
          onSave={handleSaveTask}
          onClose={() => {
            setIsTaskFormOpen(false);
            setEditingTask(undefined);
          }}
        />
      )}

      {/* 4. Five-light start gantry (timing matches an F1 start) */}
      {isGantryOpen && (
        <StartGantryModal
          isOpen={isGantryOpen}
          taskTitle={
            (pendingStintConfig?.taskId &&
              data.tasks.find((t) => t.id === pendingStintConfig.taskId)?.title) ||
            pendingStintConfig?.label ||
            undefined
          }
          subjectName={
            pendingStintConfig?.subjectId
              ? data.subjects.find((s) => s.id === pendingStintConfig.subjectId)?.name
              : "General Study"
          }
          subjectColor={
            pendingStintConfig?.subjectId
              ? data.subjects.find((s) => s.id === pendingStintConfig.subjectId)?.color
              : undefined
          }
          mode={pendingStintConfig?.mode || "focus"}
          plannedMinutes={pendingStintConfig?.plannedMinutes || 45}
          workMinutes={pendingStintConfig?.workMinutes}
          breakMinutes={pendingStintConfig?.breakMinutes}
          onStart={() => {
            if (pendingStintConfig) {
              executeStartLiveStint(pendingStintConfig);
            } else {
              setIsGantryOpen(false);
            }
          }}
          onCancel={() => {
            setIsGantryOpen(false);
            setPendingStintConfig(null);
          }}
        />
      )}
    </div>
  );
}
