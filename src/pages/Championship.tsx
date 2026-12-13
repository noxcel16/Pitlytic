import { localDateKey } from "../engine/time";
import React, { useState } from "react";
import { AppData, Campaign } from "../types";
import { Plus, Trash2, CheckCircle2, Clock, Calendar } from "lucide-react";

interface ChampionshipProps {
  data: AppData;
  onSaveCampaign: (campaign: Campaign) => void;
  onDeleteCampaign: (campaignId: string) => void;
}

export const Championship: React.FC<ChampionshipProps> = ({
  data,
  onSaveCampaign,
  onDeleteCampaign,
}) => {
  const { campaigns, subjects, tasks, stints } = data;
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(localDateKey(Date.now()));
  const [endDate, setEndDate] = useState(
    localDateKey(Date.now() + 60 * 24 * 60 * 60 * 1000)
  );
  const [targetHours, setTargetHours] = useState("60");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newCampaign: Campaign = {
      id: `camp-${Date.now()}`,
      name: name.trim(),
      startDate,
      endDate,
      targetMinutes: Math.max(5, parseInt(targetHours, 10) || 50) * 60,
      objectiveIds: [],
      goalIds: [],
      subjectIds: selectedSubjectIds.length > 0 ? selectedSubjectIds : subjects.map((s) => s.id),
      createdAt: new Date().toISOString(),
    };

    onSaveCampaign(newCampaign);
    setShowCreateModal(false);
    setName("");
  };

  const calculateCampaignMetrics = (campaign: Campaign) => {
    const start = new Date(campaign.startDate).getTime();
    const end = new Date(campaign.endDate).getTime();
    const now = Date.now();

    const totalDurationMs = Math.max(1, end - start);
    const elapsedDurationMs = Math.max(0, Math.min(totalDurationMs, now - start));
    const timeElapsedPercent = Math.round((elapsedDurationMs / totalDurationMs) * 100);
    const daysRemaining = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));

    const relevantSubjIds =
      campaign.subjectIds && campaign.subjectIds.length > 0
        ? campaign.subjectIds
        : subjects.map((s) => s.id);

    const relevantTasks = tasks.filter((t) => relevantSubjIds.includes(t.subjectId));
    const completedTasks = relevantTasks.filter((t) => t.status === "done");
    const taskCompletionRate =
      relevantTasks.length > 0
        ? Math.round((completedTasks.length / relevantTasks.length) * 100)
        : 0;

    const relevantStints = stints.filter((s) => {
      const stintTime = new Date(s.startedAt).getTime();
      return relevantSubjIds.includes(s.subjectId) && stintTime >= start && stintTime <= end;
    });

    const actualStudyMins = relevantStints.reduce((acc, s) => acc + s.studyMinutes, 0);
    const targetMins = campaign.targetMinutes || 3600;
    const hoursDeliveryRate = Math.min(100, Math.round((actualStudyMins / targetMins) * 100));

    const overallProgress =
      relevantTasks.length > 0
        ? Math.round(taskCompletionRate * 0.5 + hoursDeliveryRate * 0.5)
        : hoursDeliveryRate;

    return {
      daysRemaining,
      timeElapsedPercent,
      taskCompletionRate,
      completedTaskCount: completedTasks.length,
      totalTaskCount: relevantTasks.length,
      actualStudyMins,
      targetMins,
      hoursDeliveryRate,
      overallProgress,
    };
  };

  return (
    <div className="max-w-3xl mx-auto py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">
            Championship
          </h1>
          <p className="text-sm text-ink-faint mt-0.5">
            Long-term study targets and exam campaigns.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white rounded text-xs font-medium transition-colors inline-flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          New Campaign
        </button>
      </div>

      {/* Goals list */}
      {campaigns.length === 0 ? (
        <div className="py-16 text-center text-ink-faint space-y-3">
          <p className="text-sm">
            No active campaigns created yet.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-1.5 bg-surface-raised hover:bg-surface-raised text-ink-muted rounded text-xs border border-line-strong transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="w-3 h-3" />
            Create Campaign
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {campaigns.map((camp) => {
            const metrics = calculateCampaignMetrics(camp);

            return (
              <div
                key={camp.id}
                className="bg-surface border border-line rounded-lg p-5 space-y-5"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
                  <div>
                    <h2 className="text-base font-semibold text-ink">
                      {camp.name}
                    </h2>
                    <p className="text-xs text-ink-faint mt-0.5">
                      Target: {camp.startDate} to {camp.endDate}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-ink-muted">
                      {metrics.daysRemaining} days left
                    </span>

                    <button
                      onClick={() => {
                        if (confirm(`Delete campaign "${camp.name}"?`)) {
                          onDeleteCampaign(camp.id);
                        }
                      }}
                      className="p-1.5 text-ink-faint hover:text-red-400 transition-colors"
                      title="Delete Campaign"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-ink-muted">Progress</span>
                    <span className="text-ink font-mono">
                      {metrics.overallProgress}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-raised rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-color)] rounded-full transition-all duration-300"
                      style={{ width: `${metrics.overallProgress}%` }}
                    />
                  </div>
                </div>

                {/* Metrics Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 bg-surface-raised rounded border border-line space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Tasks Done</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                    <div className="text-base font-semibold text-ink">
                      {metrics.completedTaskCount} / {metrics.totalTaskCount}
                    </div>
                    <span className="text-[11px] text-ink-faint block">
                      {metrics.taskCompletionRate}% completed
                    </span>
                  </div>

                  <div className="p-3 bg-surface-raised rounded border border-line space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Study Hours</span>
                      <Clock className="w-3.5 h-3.5 text-ink-muted" />
                    </div>
                    <div className="text-base font-semibold text-ink">
                      {(metrics.actualStudyMins / 60).toFixed(1)}h / {(metrics.targetMins / 60).toFixed(0)}h
                    </div>
                    <span className="text-[11px] text-ink-faint block">
                      {metrics.hoursDeliveryRate}% of target
                    </span>
                  </div>

                  <div className="p-3 bg-surface-raised rounded border border-line space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>Schedule Elapsed</span>
                      <Calendar className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="text-base font-semibold text-ink">
                      {metrics.timeElapsedPercent}%
                    </div>
                    <span className="text-[11px] text-ink-faint block truncate">
                      {metrics.daysRemaining} days remaining
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-line rounded-lg p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-semibold text-ink">
              Create Campaign
            </h3>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-muted block">
                  Campaign Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Midterm Exams, MCAT Prep, Semester Final"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-white placeholder-ink-faint focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink-muted block">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink-muted block">
                    Target End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-surface-raised border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[var(--accent-color)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-muted block">
                  Target Study Hours
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={targetHours}
                  onChange={(e) => setTargetHours(e.target.value)}
                  className="w-full bg-surface-raised border border-line rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 text-xs text-ink-muted hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white rounded text-xs font-medium transition-colors"
                >
                  Save Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
