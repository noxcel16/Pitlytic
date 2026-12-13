import React from "react";

export interface StripBlock {
  key: string;
  startMs: number;
  endMs: number;
  color: string;
  label: string;
  live?: boolean;
}

const START_H = 6;
const END_H = 24;

/**
 * A 06:00–24:00 strip showing when today's sessions happened. Each block is one session,
 * coloured by subject. Position is linear in time, so gaps are honest.
 */
export const DayStrip: React.FC<{ dayStartMs: number; blocks: StripBlock[]; now: number }> = ({ dayStartMs, blocks, now }) => {
  const t0 = dayStartMs + START_H * 3_600_000;
  const span = (END_H - START_H) * 3_600_000;
  const pct = (ms: number) => Math.max(0, Math.min(100, ((ms - t0) / span) * 100));
  const nowPct = pct(now);
  const hours = [6, 9, 12, 15, 18, 21, 24];
  return (
    <div className="space-y-2">
      <div className="relative h-9 rounded-sm bg-surface-raised overflow-hidden">
        {blocks.map(b => {
          const left = pct(b.startMs);
          const width = Math.max(0.6, pct(b.endMs) - left);
          return (
            <div
              key={b.key}
              title={b.label}
              className={`absolute top-1.5 bottom-1.5 rounded-[2px] ${b.live ? "animate-pulse" : ""}`}
              style={{ left: `${left}%`, width: `${width}%`, background: b.color }}
            />
          );
        })}
        {nowPct > 0 && nowPct < 100 && <div className="absolute top-0 bottom-0 w-px bg-ink/70" style={{ left: `${nowPct}%` }} aria-label="Now" />}
      </div>
      <div className="relative h-4 font-mono text-[10px] text-ink-faint">
        {hours.map(h => (
          <span key={h} className={`absolute top-0 ${h === END_H ? "-translate-x-full" : ""}`} style={{ left: `${((h - START_H) / (END_H - START_H)) * 100}%` }}>
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
    </div>
  );
};
