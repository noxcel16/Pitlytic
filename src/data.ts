import { AppData, Subject, Settings } from "./types";

export const DEFAULT_SUBJECTS: Subject[] = [
  {
    id: "subj-math",
    name: "Mathematics",
    category: "STEM",
    icon: "Calculator",
    color: "#3b82f6", // Blue
    createdAt: new Date().toISOString(),
    archived: false,
    order: 1,
  },
  {
    id: "subj-phys",
    name: "Physics",
    category: "STEM",
    icon: "Atom",
    color: "#ef4444", // Red
    createdAt: new Date().toISOString(),
    archived: false,
    order: 2,
  },
  {
    id: "subj-chem",
    name: "Chemistry",
    category: "STEM",
    icon: "FlaskConical",
    color: "#10b981", // Green
    createdAt: new Date().toISOString(),
    archived: false,
    order: 3,
  },
  {
    id: "subj-cs",
    name: "Computer Science",
    category: "Engineering",
    icon: "Cpu",
    color: "#8b5cf6", // Purple
    createdAt: new Date().toISOString(),
    archived: false,
    order: 4,
  },
  {
    id: "subj-eng",
    name: "Literature & Language",
    category: "Humanities",
    icon: "BookOpen",
    color: "#f59e0b", // Amber
    createdAt: new Date().toISOString(),
    archived: false,
    order: 5,
  },
];

export const DEFAULT_SETTINGS: Settings = {
  userName: "Driver 01",
  studyTargetMinutes: 180, // 3 hours default target
  schoolYear: "Senior / Term 2026",
  theme: "dark",
  accent: "cyan",
  backgroundStyle: "minimal",
  backgroundIntensity: 100,
  uiDensity: "balanced",
  reducedAnimations: false,
  startCountdownEnabled: true,
  notifications: {
    taskReminders: true,
    deadlines: true,
    streaks: true,
    milestones: true,
  },
};

/**
 * Clean slate initial AppData.
 * STRICT DATA INTEGRITY MANDATE:
 * Absolutely zero fake study history, zero fake stints, zero fake completed tasks.
 */
export const INITIAL_APP_DATA: AppData = {
  subjects: DEFAULT_SUBJECTS,
  tasks: [],
  stints: [],
  practiceTests: [],
  objectives: [],
  campaigns: [],
  goals: [],
  offDays: [],
  events: [],
  experiments: [],
  schemaVersion: 4,
  settings: DEFAULT_SETTINGS,
  activeStint: null,
};
