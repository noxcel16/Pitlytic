export type Priority = "high" | "medium" | "low";

export type TaskStatus = "todo" | "in-progress" | "done";

export type StintMode = "focus" | "pomodoro" | "practice-test";

export type StintSource = "live" | "retrospective";

export type Focus = "poor" | "okay" | "good" | "excellent";

export type Difficulty = "easy" | "normal" | "hard";

/** 1 = barely anything, 2 = some of it, 3 = most of it, 4 = all of it. Optional on every stint. */
export type AccomplishmentRating = 1 | 2 | 3 | 4;

export interface Subject {
  id: string;
  name: string;
  category: string;
  icon: string;
  color?: string;
  createdAt: string;
  archived: boolean;
  order: number;
}

export interface Task {
  id: string;
  title: string;
  subjectId: string;
  priority: Priority;
  dueDate: string;
  estimatedMinutes: number;
  actualMinutes: number;
  status: TaskStatus;
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

export interface Stint {
  id: string;
  subjectId: string;
  taskId?: string;
  mode: StintMode;
  source: StintSource;
  startedAt: string;
  endedAt: string;
  studyMinutes: number;
  pitStopMinutes: number;
  plannedMinutes?: number;
  focus?: Focus;
  difficulty?: Difficulty;
  /** Free-text notes about what was done (kept from v0.3 under its original name). */
  accomplishment?: string;
  /** v0.4: structured self-assessment of how much of the session goal was achieved. */
  accomplishmentRating?: AccomplishmentRating;
  /** v0.4: id of the live session this stint came from; links it to its telemetry events. */
  sessionId?: string;
  label?: string;
  createdAt: string;
}

export interface ActiveStint {
  id: string;
  subjectId: string;
  taskId?: string;
  mode: StintMode;
  source: "live";
  startedAt: string; // ISO string
  plannedMinutes?: number;
  /** Pomodoro only: work block length in minutes (default 25). */
  workMinutes?: number;
  /** Pomodoro only: break length in minutes (default 5). */
  breakMinutes?: number;
  pitStartedAt?: string; // ISO string if currently in pit stop
  accumulatedPitMs: number; // accumulated pit pause in ms
  label?: string;
}

export interface PracticeTest {
  id: string;
  subjectId: string;
  taskId?: string;
  topic: string;
  questionCount: number;
  correctCount: number;
  score: number;
  durationMinutes: number;
  difficulty?: Difficulty;
  createdAt: string;
}

export interface Objective {
  id: string;
  name: string;
  taskIds: string[];
}

export interface Campaign {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  targetMinutes?: number;
  objectiveIds: string[];
  goalIds: string[];
  subjectIds?: string[];
  createdAt: string;
}

export interface Goal {
  id: string;
  name: string;
  type: "quarterly" | "half-yearly" | "annual" | "custom";
  createdAt: string;
}

export interface OffDay {
  id: string;
  date: string;
  label: string;
}

export type ThemeMode = "dark" | "light" | "system";
export type AccentColor = "red" | "amber" | "cyan" | "emerald";
export type BackgroundStyle = "circuit" | "pitlane" | "night_circuit" | "telemetry" | "minimal";
export type UiDensity = "compact" | "balanced" | "spacious";

export interface Settings {
  userName: string;
  studyTargetMinutes: number;
  schoolYear: string;
  theme: ThemeMode;
  accent: AccentColor;
  backgroundStyle: BackgroundStyle;
  backgroundIntensity: number; // 0 to 100
  uiDensity: UiDensity;
  reducedAnimations: boolean;
  startCountdownEnabled?: boolean; // 5-red-light launch sequence
  notifications: {
    taskReminders: boolean;
    deadlines: boolean;
    streaks: boolean;
    milestones: boolean;
  };
}

export type TelemetryEventType =
  | "STINT_STARTED"
  | "STINT_PAUSED"
  | "STINT_RESUMED"
  | "STINT_COMPLETED"
  | "STINT_CANCELLED"
  | "TASK_CREATED"
  | "TASK_COMPLETED"
  | "OBJECTIVE_UPDATED"
  | "EXPERIMENT_STARTED"
  | "EXPERIMENT_COMPLETED";

export type TelemetryEntityType = "stint" | "task" | "objective" | "experiment";

export interface TelemetryEvent {
  /** Deterministic: `${type}:${entityId}:${timestamp}` so a replayed event cannot be stored twice. */
  id: string;
  type: TelemetryEventType;
  timestamp: string; // ISO
  entityType: TelemetryEntityType;
  entityId: string;
  payload: Record<string, string | number | boolean | null>;
  schemaVersion: number;
}

export type ExperimentVariable = "session_length" | "time_of_day" | "study_mode" | "breaks";
export type ExperimentStatus = "draft" | "running" | "completed" | "abandoned";
export type ExperimentOutcomeId = "focus_mean" | "accomplishment_mean" | "avg_session_min" | "planning_accuracy" | "pause_ratio";
export type DayPeriod = "morning" | "afternoon" | "evening" | "night";

/** Describes which sessions count as an observation for a group in an experiment. */
export interface ObservationFilter {
  subjectId?: string;
  minActiveMin?: number;
  maxActiveMin?: number;
  periods?: DayPeriod[];
  modes?: StintMode[];
  breaks?: "none" | "some";
}

export interface ExperimentGroupResult {
  sessionCount: number;
  sessionIds: string[];
  values: Record<string, number | null>;
}

export interface ExperimentOutcomeResult {
  outcome: ExperimentOutcomeId;
  baseline: number | null;
  trial: number | null;
  difference: number | null;
  nBaseline: number;
  nTrial: number;
  cliffsDelta: number | null;
  effectLabel: "negligible" | "small" | "medium" | "large" | null;
  reliable: boolean;
}

export interface ExperimentResultSnapshot {
  computedAt: string;
  outcomes: ExperimentOutcomeResult[];
  baseline: ExperimentGroupResult;
  trial: ExperimentGroupResult;
  limitations: string[];
  headline: string;
}

export interface Experiment {
  id: string;
  name: string;
  hypothesis: string;
  variable: ExperimentVariable;
  status: ExperimentStatus;
  createdAt: string;
  baselineStart: string; // YYYY-MM-DD (local)
  baselineEnd: string;
  trialStart: string;
  trialEnd: string;
  baselineFilter: ObservationFilter;
  trialFilter: ObservationFilter;
  outcomes: ExperimentOutcomeId[];
  startedAt?: string;
  completedAt?: string;
  conclusion?: string;
  result?: ExperimentResultSnapshot;
}

export interface AppData {
  /** Schema version of the persisted blob. Absent on v0.3 data (treated as 3). */
  schemaVersion?: number;
  events: TelemetryEvent[];
  experiments: Experiment[];
  subjects: Subject[];
  tasks: Task[];
  stints: Stint[];
  practiceTests: PracticeTest[];
  objectives: Objective[];
  campaigns: Campaign[];
  goals: Goal[];
  offDays: OffDay[];
  settings: Settings;
  activeStint?: ActiveStint | null;
}

export interface Recommendation {
  task: Task;
  subject?: Subject;
  score: number;
  urgencyLabel: string;
  reasons: string[];
}
