import React, { useMemo, useState } from "react";
import { AppData, Task, Stint } from "../types";
import { calculateNextMove } from "../services/recommendations";
import { localDateKey, todayKey, addDays, startOfDayMs } from "../engine/time";
import { DayStrip, StripBlock } from "../components/DayStrip";
import { PageHeader, Section, Button, Empty, Mono, Modal } from "../components/ui";
import { Play, Plus, History, Trash2, ArrowRight } from "lucide-react";
import { formatMinutes, formatMinutesShort } from "../services/format";

interface HomeProps {
  data: AppData;
  onNavigate: (tab: any) => void;
  onStartStintForTask: (task: Task) => void;
  onOpenStintSetup: () => void;
  onOpenRetrospective: () => void;
  onOpenNewTask: () => void;
  onDeleteStint?: (stintId: string) => void;
}

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`);
const fmtClock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const fmtDue = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };
const greeting = (h: number) => (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");

export const Home: React.FC<HomeProps> = ({ data, onNavigate, onStartStintForTask, onOpenStintSetup, onOpenRetrospective, onOpenNewTask, onDeleteStint }) => {
  const { tasks, stints, subjects, activeStint, campaigns, settings } = data;
  const now = Date.now();
  const today = todayKey(now);
  const subjectById = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const colorOf = (id: string) => subjectById.get(id)?.color || "#7c8cff";
  const nameOf = (id: string) => subjectById.get(id)?.name || "Unassigned";
  const nextMove = calculateNextMove(data);
  const [stintToDelete, setStintToDelete] = useState<Stint | null>(null);

  const todays = stints.filter(s => localDateKey(Date.parse(s.startedAt)) === today);
  const todayStudy = todays.reduce((a, s) => a + s.studyMinutes, 0);
  const todayPause = todays.reduce((a, s) => a + s.pitStopMinutes, 0);
  const completedToday = tasks.filter(t => t.status === "done" && t.completedAt && localDateKey(Date.parse(t.completedAt)) === today).length;
  const target = settings.studyTargetMinutes || 0;

  const openTasks = tasks.filter(t => t.status !== "done");
  const upNext = [...openTasks].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999")).slice(0, 5);

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -(6 - i)));
  const weekMinutes = week.map(d => stints.filter(s => localDateKey(Date.parse(s.startedAt)) === d).reduce((a, s) => a + s.studyMinutes, 0));
  const weekMax = Math.max(1, ...weekMinutes);

  const blocks: StripBlock[] = todays.map(s => ({
    key: s.id,
    startMs: Date.parse(s.startedAt),
    endMs: Date.parse(s.endedAt),
    color: colorOf(s.subjectId),
    label: `${nameOf(s.subjectId)} · ${formatMinutes(s.studyMinutes)}`,
  }));
  if (activeStint) {
    const started = Date.parse(activeStint.startedAt);
    blocks.push({ key: "live", startMs: started, endMs: now, color: colorOf(activeStint.subjectId), label: "Running now", live: true });
  }

  const hour = new Date(now).getHours();
  const nextCampaign = campaigns[0];

  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-10 space-y-12">
      <PageHeader
        eyebrow={new Date(now).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long" })}
        title={`${greeting(hour)}, ${settings.userName || "there"}.`}
        actions={
          <>
            <Button variant="ghost" onClick={onOpenRetrospective}><History className="w-4 h-4" /> Log past study</Button>
            <Button variant="primary" onClick={onOpenStintSetup}><Play className="w-4 h-4 fill-current" /> {activeStint ? "Open session" : "Start session"}</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-12">
        <div className="space-y-12 min-w-0">
          {/* 1. What is happening today */}
          <Section title="Today" meta={`${todays.length} session${todays.length === 1 ? "" : "s"}`}>
            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <div>
                <Mono className="text-4xl text-ink">{fmtMin(todayStudy)}</Mono>
                <p className="text-xs text-ink-faint mt-1">studied</p>
              </div>
              <div>
                <Mono className="text-xl text-ink-muted">{todayPause}m</Mono>
                <p className="text-xs text-ink-faint mt-1">paused</p>
              </div>
              <div>
                <Mono className="text-xl text-ink-muted">{completedToday}</Mono>
                <p className="text-xs text-ink-faint mt-1">tasks done</p>
              </div>
              {target > 0 && (
                <div className="flex-1 min-w-[160px] self-end">
                  <div className="flex justify-between text-xs text-ink-faint mb-1.5">
                    <span>Daily target {fmtMin(target)}</span>
                    <Mono>{Math.round((todayStudy / target) * 100)}%</Mono>
                  </div>
                  <div className="h-px bg-line relative">
                    <div className="absolute inset-y-[-1px] left-0 h-[3px] bg-accent" style={{ width: `${Math.min(100, (todayStudy / target) * 100)}%` }} />
                  </div>
                </div>
              )}
            </div>
            <div className="pt-4">
              <DayStrip dayStartMs={startOfDayMs(today)} blocks={blocks} now={now} />
              {blocks.length === 0 && <p className="text-xs text-ink-faint pt-1">Nothing logged yet today. Your sessions will appear here as blocks on the day.</p>}
            </div>
          </Section>

          {/* 2. What should I work on next */}
          <Section title="Next" meta={nextMove ? "recommended" : undefined}>
            {nextMove ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <span className="w-2 h-2 rounded-full" style={{ background: colorOf(nextMove.task.subjectId) }} />
                  <span>{nameOf(nextMove.task.subjectId)}</span>
                  {nextMove.task.dueDate && <><span className="text-ink-faint">·</span><span>due {fmtDue(nextMove.task.dueDate)}</span></>}
                </div>
                <h3 className="font-serif text-[26px] leading-snug text-ink">{nextMove.task.title}</h3>
                <p className="text-sm text-ink-muted">{nextMove.reasons.slice(0, 3).join(" · ")}</p>
                <div className="flex items-center gap-2 pt-1">
                  <Button variant="primary" onClick={() => onStartStintForTask(nextMove.task)}><Play className="w-4 h-4 fill-current" /> Start on this</Button>
                  <Button variant="ghost" onClick={() => onNavigate("tasks")}>All tasks <ArrowRight className="w-3.5 h-3.5" /></Button>
                  <span className="ml-auto font-mono text-xs text-ink-faint">{nextMove.task.estimatedMinutes ? `${nextMove.task.estimatedMinutes} min est.` : ""}</span>
                </div>
              </div>
            ) : (
              <Empty title="No open tasks.">
                Add a task and Pitlytic will suggest what to study next, based on deadlines, priority and what you have neglected.
                <div className="pt-3"><Button variant="quiet" size="sm" onClick={onOpenNewTask}><Plus className="w-3.5 h-3.5" /> New task</Button></div>
              </Empty>
            )}
          </Section>

          {/* 3. Up next */}
          <Section title="Tasks" meta={`${openTasks.length} open`} action={<Button variant="ghost" size="sm" onClick={() => onNavigate("tasks")}>View all</Button>}>
            {upNext.length === 0 ? (
              <p className="text-sm text-ink-muted py-2">Nothing open. <button className="underline underline-offset-2 hover:text-ink" onClick={onOpenNewTask}>Add a task</button>.</p>
            ) : (
              <ul className="divide-y divide-line">
                {upNext.map(t => (
                  <li key={t.id} className="group flex items-center gap-4 py-3">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: colorOf(t.subjectId) }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink truncate">{t.title}</p>
                      <p className="text-xs text-ink-faint">{nameOf(t.subjectId)}{t.priority === "high" ? " · high priority" : ""}</p>
                    </div>
                    <Mono className="text-xs text-ink-faint hidden sm:block">{t.dueDate ? fmtDue(t.dueDate) : "no date"}</Mono>
                    <Mono className="text-xs text-ink-muted w-14 text-right">{t.estimatedMinutes ? `${t.estimatedMinutes}m` : ""}</Mono>
                    <Button variant="ghost" size="sm" onClick={() => onStartStintForTask(t)} aria-label={`Start ${t.title}`}><Play className="w-3.5 h-3.5 fill-current" /></Button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* Today's log, with delete */}
          {todays.length > 0 && (
            <Section title="Sessions today" meta={`${todays.length}`}>
              <ul className="divide-y divide-line">
                {[...todays].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).map(s => (
                  <li key={s.id} className="group flex items-center gap-4 py-3">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: colorOf(s.subjectId) }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink truncate">{nameOf(s.subjectId)}{s.label ? <span className="text-ink-faint"> · {s.label}</span> : null}</p>
                      <p className="text-xs text-ink-faint">{fmtClock(Date.parse(s.startedAt))} – {fmtClock(Date.parse(s.endedAt))}{s.accomplishment ? ` · ${s.accomplishment}` : ""}</p>
                    </div>
                    <Mono className="text-sm text-ink">{formatMinutesShort(s.studyMinutes)}</Mono>
                    {s.pitStopMinutes > 0 && <Mono className="text-xs text-ink-faint">+{s.pitStopMinutes}m pause</Mono>}
                    {onDeleteStint && (
                      <button onClick={() => setStintToDelete(s)} aria-label="Delete session" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-ink-faint hover:text-danger transition-opacity p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        {/* Right rail: recent days and campaigns */}
        <aside className="space-y-12">
          <Section title="Last 7 days" meta={fmtMin(weekMinutes.reduce((a, b) => a + b, 0))}>
            <ol className="space-y-2.5">
              {week.map((d, i) => {
                const [y, m, day] = d.split("-").map(Number);
                const label = new Date(y, m - 1, day).toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
                return (
                  <li key={d} className="grid grid-cols-[72px_1fr_44px] items-center gap-3 text-xs">
                    <span className={d === today ? "text-ink" : "text-ink-faint"}>{label}</span>
                    <div className="h-1.5 bg-surface-raised rounded-full overflow-hidden">
                      <div className="h-full bg-accent/80 rounded-full" style={{ width: `${(weekMinutes[i] / weekMax) * 100}%` }} />
                    </div>
                    <Mono className="text-right text-ink-muted">{weekMinutes[i] ? `${weekMinutes[i]}m` : "—"}</Mono>
                  </li>
                );
              })}
            </ol>
          </Section>

          {nextCampaign && (
            <Section title="Campaign" action={<Button variant="ghost" size="sm" onClick={() => onNavigate("championship")}>Open</Button>}>
              <p className="text-sm text-ink">{nextCampaign.name}</p>
              <p className="text-xs text-ink-faint mt-1">Ends <Mono>{nextCampaign.endDate}</Mono></p>
            </Section>
          )}
        </aside>
      </div>

      {stintToDelete && (
        <Modal title="Delete this session?" onClose={() => setStintToDelete(null)}>
          <p className="text-sm text-ink-muted">
            {formatMinutes(stintToDelete.studyMinutes)} of {nameOf(stintToDelete.subjectId)} will be removed from your history and from every chart.
          </p>
          <div className="flex justify-end gap-2 pt-5">
            <Button variant="ghost" onClick={() => setStintToDelete(null)}>Cancel</Button>
            <Button variant="danger" onClick={() => { onDeleteStint?.(stintToDelete.id); setStintToDelete(null); }}>Delete session</Button>
          </div>
        </Modal>
      )}
    </div>
  );
};
