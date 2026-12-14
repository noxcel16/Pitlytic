import type { ActiveStint, AppData } from "../types";
import { INITIAL_APP_DATA } from "../data";
import { CURRENT_SCHEMA_VERSION, migrateAppData, type MigrationReport } from "../engine/migrate";
import { createSampleData } from "../engine/sampleData";

/**
 * Persistence (localStorage). v0.4 writes to its own key and never modifies the v0.3 key,
 * so the v0.3 data stays on disk as a built-in backup after upgrading.
 */
export const STORAGE_KEY = "pitlytic_v0.4_data";
export const V03_STORAGE_KEY = "pitlane_os_v0.3_data";
export const ACTIVE_STINT_KEY = "pitlane_os_v0.3_active_stint"; // unchanged so a running session survives the upgrade
const LEGACY_STORAGE_KEYS = [V03_STORAGE_KEY, "pitlane_os_v0.2_data", "pitlane_os_data"];
const BACKUP_PREFIX = "pitlytic_backup_";
/** Which dataset the app is showing. Sample data lives under its own key and never touches real data. */
export const SOURCE_KEY = "pitlytic_data_source";
export const SAMPLE_KEY = "pitlytic_sample_v0.4_data";
export type DataSource = "real" | "sample";

export function getDataSource(): DataSource {
  try {
    return localStorage.getItem(SOURCE_KEY) === "sample" ? "sample" : "real";
  } catch {
    return "real";
  }
}

export function setDataSource(source: DataSource): void {
  try {
    if (source === "real") localStorage.removeItem(SOURCE_KEY);
    else localStorage.setItem(SOURCE_KEY, "sample");
  } catch (err) {
    console.error("Failed to switch data source:", err);
  }
}

/** The key the active dataset is read from and written to. */
function activeKey(): string {
  return getDataSource() === "sample" ? SAMPLE_KEY : STORAGE_KEY;
}

export interface LoadResult {
  data: AppData;
  report: MigrationReport | null;
  /** Human-readable problems the UI can show (corrupt key preserved, etc.). */
  notices: string[];
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function tryParse(raw: string): unknown | undefined {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function writeBackup(label: string, raw: string): boolean {
  try {
    localStorage.setItem(`${BACKUP_PREFIX}${label}`, raw);
    return true;
  } catch {
    return false;
  }
}

export function listBackups(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(BACKUP_PREFIX)) out.push(k.slice(BACKUP_PREFIX.length));
    }
  } catch {
    /* ignore */
  }
  return out.sort();
}

export function loadAppDataDetailed(): LoadResult {
  const notices: string[] = [];

  if (getDataSource() === "sample") {
    const raw = readRaw(SAMPLE_KEY);
    const parsed = raw ? tryParse(raw) : undefined;
    const result = parsed !== undefined ? migrateAppData(parsed) : null;
    if (result && result.ok) return { data: { ...result.data, activeStint: getActiveStint() }, report: result.report, notices };
    // Generate fresh sample data on first use (or if the stored copy is unreadable).
    const fresh = createSampleData();
    saveAppData(fresh);
    return { data: { ...fresh, activeStint: getActiveStint() }, report: null, notices: ["Sample data loaded. Your real data is untouched."] };
  }

  const candidates: { key: string; label: string }[] = [
    { key: STORAGE_KEY, label: "v0.4 data" },
    ...LEGACY_STORAGE_KEYS.map(k => ({ key: k, label: k })),
  ];

  for (const { key, label } of candidates) {
    const raw = readRaw(key);
    if (!raw) continue;
    const parsed = tryParse(raw);
    if (parsed === undefined) {
      // Never discard unreadable data: keep a copy and fall through to the next candidate.
      writeBackup(`corrupt_${Date.now()}`, raw);
      notices.push(`Stored data under "${label}" could not be read. A copy was kept as a backup.`);
      continue;
    }
    const result = migrateAppData(parsed);
    if (!result.ok) {
      const reason = (result as { ok: false; error: string }).error;
      writeBackup(`invalid_${Date.now()}`, raw);
      notices.push(`Stored data under "${label}" failed validation (${reason}). A copy was kept as a backup.`);
      continue;
    }
    const data: AppData = { ...result.data, activeStint: getActiveStint() };
    if (key !== STORAGE_KEY) {
      // First run after upgrade: write the migrated copy to the new key, leave the old key untouched.
      const saved = saveAppData(data);
      if (!saved.ok) notices.push("Migrated your data but could not save it yet; it will be retried on the next change.");
    }
    return { data, report: result.report, notices };
  }

  return { data: { ...INITIAL_APP_DATA, activeStint: getActiveStint() }, report: null, notices };
}

export function loadAppData(): AppData {
  return loadAppDataDetailed().data;
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export function saveAppData(data: AppData): SaveResult {
  try {
    // activeStint is persisted under its own key to avoid desync.
    const { activeStint: _omit, ...rest } = data;
    const payload = JSON.stringify({ ...rest, schemaVersion: CURRENT_SCHEMA_VERSION });
    localStorage.setItem(activeKey(), payload);
    return { ok: true };
  } catch (err) {
    console.error("Failed to save Pitlytic data:", err);
    return { ok: false, error: err instanceof Error ? err.message : "Unknown storage error" };
  }
}

export function saveActiveStint(stint: ActiveStint | null): void {
  try {
    if (!stint) localStorage.removeItem(ACTIVE_STINT_KEY);
    else localStorage.setItem(ACTIVE_STINT_KEY, JSON.stringify(stint));
  } catch (err) {
    console.error("Failed to save active stint:", err);
  }
}

export function getActiveStint(): ActiveStint | null {
  try {
    const raw = localStorage.getItem(ACTIVE_STINT_KEY);
    if (!raw || raw === "null" || raw === "undefined") return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.startedAt || !parsed.subjectId) return null;
    if (!Number.isFinite(new Date(parsed.startedAt).getTime())) return null;
    return parsed as ActiveStint;
  } catch (err) {
    console.error("Failed to read active stint:", err);
    return null;
  }
}

export function clearActiveStint(): void {
  saveActiveStint(null);
}

export function exportAppData(): string {
  const data = loadAppData();
  const { activeStint: _omit, ...rest } = data;
  return JSON.stringify({ app: "pitlytic", exportedAt: new Date().toISOString(), ...rest, schemaVersion: CURRENT_SCHEMA_VERSION }, null, 2);
}

export function importAppData(jsonStr: string): { success: boolean; error?: string; data?: AppData; report?: MigrationReport } {
  const parsed = tryParse(jsonStr);
  if (parsed === undefined) {
    return {
      success: false,
      error: "This file is not a Pitlytic backup. Backups are JSON files exported from Settings → Data & Storage. Check that you picked the right file, and that it was not edited by hand.",
    };
  }
  const result = migrateAppData(parsed);
  if (!result.ok) {
    const reason = (result as { ok: false; error: string }).error;
    return {
      success: false,
      error: `${reason} Nothing was imported and your current data is unchanged.`,
    };
  }

  // Safety net: keep what is currently stored before replacing it.
  const current = readRaw(activeKey());
  if (current) writeBackup("pre_import", current);

  const saved = saveAppData(result.data);
  if (!saved.ok) return { success: false, error: `Could not save imported data: ${saved.error}` };
  return { success: true, data: result.data, report: result.report };
}

export function restoreBackup(label: string): { success: boolean; error?: string; data?: AppData } {
  const raw = readRaw(`${BACKUP_PREFIX}${label}`);
  if (!raw) return { success: false, error: "Backup not found." };
  return importAppData(raw);
}

export function resetToCleanSlate(): AppData {
  const current = readRaw(activeKey());
  if (current) writeBackup("pre_reset", current);
  clearActiveStint();
  const clean: AppData = { ...INITIAL_APP_DATA, activeStint: null };
  saveAppData(clean);
  return clean;
}
