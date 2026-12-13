import React, { useState } from "react";
import { AppData, Subject, Settings as SettingsType, AccentColor, BackgroundStyle, UiDensity } from "../types";
import {
  BookOpen,
  Palette,
  User,
  Database,
  Plus,
  Archive,
  RotateCcw,
  Trash2,
  Edit2,
  Download,
  Upload,
  AlertTriangle,
  Wrench,
} from "lucide-react";
import { VersionTapTarget, DeveloperPanel, isDevUnlocked, setDevUnlocked } from "../components/DeveloperPanel";

interface SettingsPageProps {
  data: AppData;
  onUpdateSettings: (newSettings: SettingsType) => void;
  onAddSubject: (subject: Omit<Subject, "id" | "createdAt">) => void;
  onUpdateSubject: (subject: Subject) => void;
  onArchiveSubject: (subjectId: string, archive: boolean) => void;
  onDeleteSubject: (subjectId: string) => void;
  onExportData: () => void;
  onImportData: (file: File) => void;
  onResetData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  data,
  onUpdateSettings,
  onAddSubject,
  onUpdateSubject,
  onArchiveSubject,
  onDeleteSubject,
  onExportData,
  onImportData,
  onResetData,
}) => {
  const { settings, subjects, tasks, stints } = data;
  const [devUnlocked, setDevUnlocked] = useState<boolean>(() => isDevUnlocked());
  const [activeTab, setActiveTab] = useState<"subjects" | "profile" | "appearance" | "data" | "developer">("subjects");

  // Subject Modal states
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [subjectCategory, setSubjectCategory] = useState("STEM");
  const [subjectColor, setSubjectColor] = useState("#dc2626");

  // Delete Subject Confirmation modal
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null);

  // Reset confirmation modal
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Profile Form states
  const [userName, setUserName] = useState(settings.userName);
  const [studyTargetMinutes, setStudyTargetMinutes] = useState(settings.studyTargetMinutes.toString());
  const [schoolYear, setSchoolYear] = useState(settings.schoolYear);

  const activeSubjects = subjects.filter((s) => !s.archived);
  const archivedSubjects = subjects.filter((s) => s.archived);

  // Handle Profile Save
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      userName: userName.trim() || "Student",
      studyTargetMinutes: Math.max(15, parseInt(studyTargetMinutes, 10) || 180),
      schoolYear: schoolYear.trim() || "2026",
    });
  };

  const handleOpenEditSubject = (subj: Subject) => {
    setEditingSubject(subj);
    setSubjectName(subj.name);
    setSubjectCategory(subj.category);
    setSubjectColor(subj.color || "#dc2626");
  };

  const handleOpenAddSubject = () => {
    setIsAddingSubject(true);
    setSubjectName("");
    setSubjectCategory("STEM");
    setSubjectColor("#dc2626");
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;

    if (editingSubject) {
      onUpdateSubject({
        ...editingSubject,
        name: subjectName.trim(),
        category: subjectCategory.trim() || "General",
        color: subjectColor,
      });
      setEditingSubject(null);
    } else if (isAddingSubject) {
      onAddSubject({
        name: subjectName.trim(),
        category: subjectCategory.trim() || "General",
        icon: "BookOpen",
        color: subjectColor,
        archived: false,
        order: subjects.length + 1,
      });
      setIsAddingSubject(false);
    }
  };

  const handleExecuteDeleteSubject = () => {
    if (!subjectToDelete) return;
    onDeleteSubject(subjectToDelete.id);
    setSubjectToDelete(null);
  };

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-6">
      {/* Liquid Glass Header */}
      <div className="relative rounded-2xl p-6 sm:p-7 backdrop-blur-2xl bg-surface/88 border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.2)] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-color)]" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-ink-muted font-semibold">
              Workstation System Configuration
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Manage academic subjects, study pacing targets, and data storage.
          </p>
        </div>
      </div>

      {/* Liquid Glass Tabs Bar */}
      <div className="relative rounded-xl p-1.5 backdrop-blur-xl bg-surface/80 border border-white/15 shadow-[0_6px_20px_rgba(0,0,0,0.4),inset_0_1px_0_0_rgba(255,255,255,0.15)] overflow-x-auto flex items-center gap-1.5">
        {[
          { id: "subjects", label: "Subjects", icon: BookOpen },
          { id: "profile", label: "Profile & Targets", icon: User },
          { id: "appearance", label: "Preferences", icon: Palette },
          { id: "data", label: "Data & Storage", icon: Database },
          ...(devUnlocked ? [{ id: "developer", label: "Developer", icon: Wrench }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-lg text-xs transition-all flex items-center gap-2 shrink-0 font-medium ${
                isActive
                  ? "bg-white/15 text-white shadow-[0_2px_10px_rgba(0,0,0,0.3),inset_0_1px_0_0_rgba(255,255,255,0.25)] border border-white/20"
                  : "text-ink-muted hover:text-ink hover:bg-white/5 border border-transparent"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[var(--accent-color)]" : "text-ink-muted"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Glass Content Container */}
      <div className="relative rounded-2xl p-6 sm:p-7 backdrop-blur-2xl bg-surface/88 border border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.2)] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.04] via-transparent to-transparent pointer-events-none" />
        <div className="relative z-10">
          {/* TAB 1: SUBJECTS */}
          {activeTab === "subjects" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <span className="text-[11px] font-mono tracking-wider uppercase text-ink-muted font-semibold">
                  Active Subjects ({activeSubjects.length})
                </span>
                <button
                  onClick={handleOpenAddSubject}
                  className="px-3.5 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Subject</span>
                </button>
              </div>

              <div className="divide-y divide-white/10">
                {activeSubjects.map((subj) => {
                  const linkedTasksCount = tasks.filter((t) => t.subjectId === subj.id).length;
                  const linkedStintsCount = stints.filter((s) => s.subjectId === subj.id).length;

                  return (
                    <div
                      key={subj.id}
                      className="py-3.5 flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: subj.color || "#dc2626" }}
                        />
                        <div className="min-w-0">
                          <h4 className="text-sm font-medium text-ink truncate">
                            {subj.name}
                          </h4>
                          <p className="text-xs text-ink-muted mt-0.5">
                            {subj.category} · {linkedTasksCount} tasks · {linkedStintsCount} stints
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleOpenEditSubject(subj)}
                          className="p-1.5 text-ink-muted hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                          title="Edit Subject"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onArchiveSubject(subj.id, true)}
                          className="p-1.5 text-ink-muted hover:text-amber-400 rounded-lg hover:bg-white/10 transition-colors"
                          title="Archive Subject"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSubjectToDelete(subj)}
                          className="p-1.5 text-ink-muted hover:text-red-400 rounded-lg hover:bg-white/10 transition-colors"
                          title="Delete Subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Archived Subjects */}
              {archivedSubjects.length > 0 && (
                <div className="pt-6 border-t border-white/10 space-y-3">
                  <span className="text-[11px] font-mono tracking-wider uppercase text-ink-muted font-semibold block">
                    Archived Subjects ({archivedSubjects.length})
                  </span>

                  <div className="divide-y divide-white/10">
                    {archivedSubjects.map((subj) => (
                      <div
                        key={subj.id}
                        className="py-3 flex items-center justify-between gap-3 text-ink-muted"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0 opacity-50"
                            style={{ backgroundColor: subj.color || "#6b7280" }}
                          />
                          <span className="text-xs truncate">
                            {subj.name} (Archived)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onArchiveSubject(subj.id, false)}
                            className="px-2.5 py-1 bg-white/10 hover:bg-white/15 text-ink rounded-md text-xs border border-white/10 flex items-center gap-1 transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Restore
                          </button>
                          <button
                            onClick={() => setSubjectToDelete(subj)}
                            className="p-1 text-ink-faint hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROFILE & TARGETS */}
          {activeTab === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink block">
                  Display Name
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink block">
                  Daily Target (Minutes)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={studyTargetMinutes}
                  onChange={(e) => setStudyTargetMinutes(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--accent-color)]"
                />
                <p className="text-xs text-ink-muted mt-1">
                  {(+studyTargetMinutes / 60).toFixed(1)} hours/day goal used in analytics.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ink block">
                  Academic Term / Year
                </label>
                <input
                  type="text"
                  value={schoolYear}
                  onChange={(e) => setSchoolYear(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
                >
                  Save Profile
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: APPEARANCE PREFERENCES */}
          {activeTab === "appearance" && (
            <div className="space-y-6 max-w-lg">
              <div className="space-y-2">
                <label className="text-xs font-medium text-ink block">
                  Accent Color
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "red", label: "Red", color: "#dc2626" },
                    { id: "amber", label: "Amber", color: "#d97706" },
                    { id: "cyan", label: "Cyan", color: "#0891b2" },
                    { id: "emerald", label: "Emerald", color: "#059669" },
                  ].map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, accent: acc.id as AccentColor })}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                        settings.accent === acc.id
                          ? "border-white/40 bg-white/15 text-white"
                          : "border-white/10 bg-white/5 text-ink-muted hover:border-white/20"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: acc.color }} />
                      <span className="text-xs">{acc.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-ink block">
                  Visual Background
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: "circuit", label: "Circuit Board (Default)", desc: "Solid white PCB circuit traces over background" },
                    { id: "night_circuit", label: "White Technical Grid", desc: "Crisp white technical mesh grid lines" },
                    { id: "telemetry", label: "Telemetry Matrix", desc: "White precision telemetry coordinate lines" },
                    { id: "minimal", label: "Plain", desc: "Solid background, no patterns" },
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, backgroundStyle: bg.id as BackgroundStyle })}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        settings.backgroundStyle === bg.id
                          ? "bg-white/15 text-white border-[var(--accent-color)]"
                          : "border-white/10 bg-white/5 text-ink-muted hover:border-white/20"
                      }`}
                    >
                      <p className="text-xs font-medium">{bg.label}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5">{bg.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 5-Red-Light Launch Sequence Toggle */}
              <div className="space-y-2 pt-3 border-t border-white/10">
                <label className="text-xs font-medium text-ink-muted block">
                  Stint Launch Ritual
                </label>
                <div className="flex flex-col gap-3 p-4 bg-white/[0.04] border border-white/10 rounded-xl">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-ink">5-Red-Light Starting Gantry</p>
                      <p className="text-[11px] text-ink-muted leading-relaxed">
                        Triggers an authentic Formula 1 race start countdown before every stint to clear distractions and lock in focus.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          startCountdownEnabled: settings.startCountdownEnabled === false ? true : false,
                        })
                      }
                      className={`w-11 h-6 rounded-full transition-colors relative shrink-0 mt-0.5 ${
                        settings.startCountdownEnabled !== false
                          ? "bg-emerald-600"
                          : "bg-white/15"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                          settings.startCountdownEnabled !== false
                            ? "left-6"
                            : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-ink block">
                  UI Density
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["compact", "balanced", "spacious"] as UiDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, uiDensity: d })}
                      className={`py-2 text-xs capitalize rounded-lg border transition-colors ${
                        settings.uiDensity === d
                          ? "bg-white/15 border-white/30 text-white font-medium"
                          : "bg-white/5 border-white/10 text-ink-muted hover:border-white/20"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "developer" && devUnlocked && <DeveloperPanel onLock={() => { setDevUnlocked(false); setActiveTab("data"); }} />}

          {/* TAB 4: DATA & STORAGE */}
          {activeTab === "data" && (
            <div className="space-y-6 max-w-lg">
              <VersionTapTarget onUnlock={() => { setDevUnlocked(true); setActiveTab("developer"); }} />
              <div className="space-y-2">
                <h2 className="text-xs font-mono uppercase tracking-wider text-ink font-semibold flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Backup Data
                </h2>
                <p className="text-xs text-ink-muted">
                  Download your complete study log, tasks, subjects, and settings as a JSON file.
                </p>
                <button
                  onClick={onExportData}
                  className="px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs border border-white/15 flex items-center gap-2 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Download Backup (.json)
                </button>
              </div>

              <div className="space-y-2 pt-4 border-t border-white/10">
                <h2 className="text-xs font-mono uppercase tracking-wider text-ink font-semibold flex items-center gap-2">
                  <Upload className="w-3.5 h-3.5 text-ink-muted" />
                  Restore Backup
                </h2>
                <p className="text-xs text-ink-muted">
                  Import a previously exported JSON backup file into this workstation.
                </p>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs border border-white/15 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-ink-muted" />
                  Select Backup File (.json)
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        onImportData(e.target.files[0]);
                      }
                    }}
                  />
                </label>
              </div>

              <div className="space-y-2 pt-4 border-t border-white/10">
                <h2 className="text-xs font-mono uppercase tracking-wider text-red-400 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                  Reset All Data
                </h2>
                <p className="text-xs text-ink-muted">
                  Permanently clear all recorded stints, tasks, and settings to start fresh.
                </p>
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
                >
                  Reset Data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subject Add/Edit Modal */}
      {(isAddingSubject || editingSubject) && (
        <div className="fixed inset-0 z-50 bg-canvas/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl backdrop-blur-2xl bg-surface/92 border border-white/20 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(255,255,255,0.25)] space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-transparent to-transparent pointer-events-none" />
            <h3 className="text-sm font-semibold text-white relative z-10">
              {editingSubject ? "Edit Subject" : "Add Subject"}
            </h3>

            <form onSubmit={handleSaveSubject} className="space-y-3.5 relative z-10">
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink block">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Physics, Organic Chemistry"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink block">
                  Category
                </label>
                <input
                  type="text"
                  placeholder="e.g. STEM, Humanities"
                  value={subjectCategory}
                  onChange={(e) => setSubjectCategory(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink block">
                  Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={subjectColor}
                    onChange={(e) => setSubjectColor(e.target.value)}
                    className="w-8 h-8 rounded bg-white/5 border border-white/20 cursor-pointer p-0.5"
                  />
                  <span className="text-xs font-mono text-ink-muted">
                    {subjectColor}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingSubject(false);
                    setEditingSubject(null);
                  }}
                  className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
                >
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Subject Confirmation */}
      {subjectToDelete && (
        <div className="fixed inset-0 z-50 bg-canvas/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl backdrop-blur-2xl bg-surface/92 border border-white/20 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(255,255,255,0.25)] space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-transparent to-transparent pointer-events-none" />
            <h4 className="text-sm font-semibold text-white relative z-10">
              Delete "{subjectToDelete.name}"?
            </h4>
            <p className="text-xs text-ink-muted leading-relaxed relative z-10">
              Deleting is permanent. To retain historical study records without cluttering your list, choose <strong>Archive</strong> instead.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 relative z-10">
              <button
                onClick={() => setSubjectToDelete(null)}
                className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteDeleteSubject}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
              >
                Delete Subject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-canvas/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl backdrop-blur-2xl bg-surface/92 border border-white/20 p-6 shadow-[0_20px_60px_rgba(0,0,0,0.8),inset_0_1px_0_0_rgba(255,255,255,0.25)] space-y-4 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-transparent to-transparent pointer-events-none" />
            <h4 className="text-sm font-semibold text-white relative z-10">
              Reset all data?
            </h4>
            <p className="text-xs text-ink-muted leading-relaxed relative z-10">
              This will erase all recorded stints, tasks, and telemetry data permanently.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 relative z-10">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onResetData();
                  setShowResetConfirm(false);
                }}
                className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-medium transition-colors shadow-sm"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
