import { localDateKey } from "../engine/time";
import { AppData, Recommendation, Subject, Task } from "../types";

export function calculateNextMove(data: AppData): Recommendation | null {
  const { tasks, subjects, stints, campaigns, objectives } = data;

  // Filter for uncompleted tasks
  const openTasks = tasks.filter(t => t.status !== "done");

  if (openTasks.length === 0) {
    return null;
  }

  const now = new Date();
  const todayStr = localDateKey(now.getTime());

  // Map of subjectId -> days since last stint
  const subjectLastStudiedDays: Record<string, number> = {};
  for (const subj of subjects) {
    const subjStints = stints.filter(s => s.subjectId === subj.id);
    if (subjStints.length === 0) {
      subjectLastStudiedDays[subj.id] = 99; // Never studied
    } else {
      const latest = Math.max(...subjStints.map(s => new Date(s.startedAt).getTime()));
      const diffDays = Math.floor((now.getTime() - latest) / (1000 * 60 * 60 * 24));
      subjectLastStudiedDays[subj.id] = diffDays;
    }
  }

  // Active campaign task IDs
  const activeCampaignTaskIds = new Set<string>();
  const activeCampaigns = campaigns.filter(c => {
    const end = new Date(c.endDate).getTime();
    return end >= now.getTime();
  });
  for (const camp of activeCampaigns) {
    for (const objId of camp.objectiveIds) {
      const obj = objectives.find(o => o.id === objId);
      if (obj) {
        obj.taskIds.forEach(id => activeCampaignTaskIds.add(id));
      }
    }
  }

  const scoredTasks: Recommendation[] = openTasks.map(task => {
    let score = 0;
    const reasons: string[] = [];
    let urgencyLabel = "STANDARD PACING";

    const subject = subjects.find(s => s.id === task.subjectId);

    // 1. Priority Weight
    if (task.priority === "high") {
      score += 45;
      reasons.push("High priority objective");
    } else if (task.priority === "medium") {
      score += 25;
      reasons.push("Medium priority");
    } else {
      score += 10;
    }

    // 2. Due Date Urgency
    if (task.dueDate) {
      const due = new Date(task.dueDate);
      const diffHours = (due.getTime() - now.getTime()) / (1000 * 60 * 60);

      if (diffHours < 0) {
        score += 65;
        urgencyLabel = "CRITICAL / OVERDUE";
        reasons.push("Overdue deadline");
      } else if (diffHours <= 24) {
        score += 50;
        urgencyLabel = "RACE DAY / DUE TODAY";
        reasons.push("Due within 24 hours");
      } else if (diffHours <= 48) {
        score += 35;
        urgencyLabel = "APPROACHING DEADLINE";
        reasons.push("Due tomorrow");
      } else if (diffHours <= 120) {
        score += 20;
        urgencyLabel = "UPCOMING SECTOR";
        reasons.push("Due this week");
      }
    }

    // 3. Subject Telemetry Recency (Has this subject been neglected?)
    const daysSinceSubj = subjectLastStudiedDays[task.subjectId] ?? 99;
    if (daysSinceSubj >= 5) {
      score += 25;
      reasons.push(`No ${subject?.name || "subject"} stint logged in ${daysSinceSubj > 30 ? "a while" : `${daysSinceSubj} days`}`);
    } else if (daysSinceSubj >= 3) {
      score += 15;
      reasons.push(`Subject balance check (${daysSinceSubj}d since last run)`);
    }

    // 4. In-Progress Continuity
    if (task.status === "in-progress") {
      score += 20;
      reasons.push("Work in progress - momentum preservation");
    }

    // 5. Campaign Linkage
    if (activeCampaignTaskIds.has(task.id)) {
      score += 20;
      reasons.push("Linked to active championship campaign");
    }

    // 6. Time estimate vs progress
    if (task.actualMinutes > 0 && task.estimatedMinutes > 0) {
      if (task.actualMinutes >= task.estimatedMinutes) {
        score += 15;
        reasons.push("Near finish line (target time met)");
      }
    }

    return {
      task,
      subject,
      score,
      urgencyLabel,
      reasons,
    };
  });

  // Sort descending by score
  scoredTasks.sort((a, b) => b.score - a.score);

  return scoredTasks[0] || null;
}
