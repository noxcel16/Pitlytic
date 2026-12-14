import React, { useRef, useState } from "react";
import { getDataSource, setDataSource } from "../services/storage";
import { Button, Section } from "./ui";

const DEV_KEY = "pitlytic_dev_unlocked";
export const isDevUnlocked = (): boolean => {
  try { return localStorage.getItem(DEV_KEY) === "1"; } catch { return false; }
};
export const setDevUnlocked = (on: boolean): void => {
  try { if (on) localStorage.setItem(DEV_KEY, "1"); else localStorage.removeItem(DEV_KEY); } catch { /* ignore */ }
};

const TAPS_NEEDED = 7;
const WINDOW_MS = 4000;

/**
 * Hidden developer options, unlocked the same way as Android's build-number trick:
 * tap the version line seven times within four seconds.
 */
export const VersionTapTarget: React.FC<{ onUnlock: () => void }> = ({ onUnlock }) => {
  const taps = useRef<number[]>([]);
  const [hint, setHint] = useState<string | null>(null);
  const tap = () => {
    if (isDevUnlocked()) return;
    const now = Date.now();
    taps.current = [...taps.current.filter(t => now - t < WINDOW_MS), now];
    const left = TAPS_NEEDED - taps.current.length;
    if (left <= 0) {
      taps.current = [];
      setDevUnlocked(true);
      setHint("Developer options unlocked.");
      onUnlock();
    } else if (left <= 3) {
      setHint(`${left} more tap${left === 1 ? "" : "s"} to enable developer options.`);
    }
  };
  return (
    <button type="button" onClick={tap} className="text-[11px] font-mono text-ink-faint hover:text-ink-muted text-left">
      Pitlytic 0.4.1{hint ? <span className="block font-sans text-ink-muted mt-1">{hint}</span> : null}
    </button>
  );
};

export const DeveloperPanel: React.FC<{ onLock: () => void }> = ({ onLock }) => {
  const source = getDataSource();
  return (
    <div className="space-y-8 max-w-lg">
      <Section title="Developer options" meta={source === "sample" ? "sample data active" : "using your data"}>
        <p className="text-sm text-ink-muted">
          Sample data is generated from a fixed seed, so it is the same every time. It is stored separately from your data.
          Switching back never deletes anything you recorded.
        </p>
        <div className="flex flex-wrap gap-2 pt-3">
          {source === "real" ? (
            <Button variant="primary" onClick={() => { setDataSource("sample"); window.location.reload(); }}>Load sample data</Button>
          ) : (
            <Button variant="primary" onClick={() => { setDataSource("real"); window.location.reload(); }}>Return to my data</Button>
          )}
          <Button variant="quiet" onClick={() => { setDevUnlocked(false); onLock(); }}>Lock developer options</Button>
        </div>
      </Section>
      <Section title="What the sample contains">
        <ul className="text-sm text-ink-muted space-y-1 list-disc pl-5">
          <li>About 60 days of sessions across three subjects, with pauses, ratings and some retrospective entries</li>
          <li>Ten tasks with mixed deadlines and statuses, one campaign, one draft experiment</li>
          <li>One cancelled session and one deliberately invalid record, to test exclusion notices</li>
        </ul>
      </Section>
    </div>
  );
};
