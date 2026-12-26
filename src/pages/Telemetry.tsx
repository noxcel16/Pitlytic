import React, { useMemo, useState } from "react";
import { AppData } from "../types";
import { calculateSubjectStats, calculateTelemetrySummary, getDailyStudyHistory } from "../services/analytics";
import { FiveAxisPentagon, SubjectDistributionChart, DailyStudyChart } from "../components/Charts";
import { PageHeader, Section, Mono, Button } from "../components/ui";
import { normaliseAppData } from "../engine/normalise";
import { fiveAxes } from "../engine/metrics";
import { Investigations } from "../components/telemetry/Investigations";
import { ExperimentsPanel } from "../components/telemetry/ExperimentsPanel";
import { formatMinutesShort } from "../services/format";

type Section = "overview" | "investigations" | "experiments";

interface TelemetryProps {
  data: AppData;
  onOpenStintSetup: () => void;
  onOpenRetrospective: () => void;
  onSaveExperiment: (exp: AppData["experiments"][number]) => void;
}

const SECTIONS: { id: Section; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "investigations", label: "Investigations" },
  { id: "experiments", label: "Experiments" },
];

const Figure: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div>
    <Mono className="text-3xl text-ink">{value}</Mono>
    <p className="text-xs text-ink-faint mt-1">{label}</p>
  </div>
);

export const Telemetry: React.FC<TelemetryProps> = ({ data, onOpenStintSetup, onOpenRetrospective, onSaveExperiment }) => {
  const [section, setSection] = useState<Section>("overview");
  const normalised = useMemo(() => normaliseAppData(data), [data.stints, data.subjects]);
  const stints = normalised.stints;
  const axes = useMemo(() => fiveAxes(stints), [stints]);
  const summary = useMemo(() => calculateTelemetrySummary(stints), [stints]);
  const subjectStats = useMemo(() => calculateSubjectStats(stints, data.subjects), [stints, data.subjects]);
  const dailyLogs = useMemo(() => getDailyStudyHistory(stints, 7), [stints]);

  const fmtH = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
  return (
    <div className="max-w-5xl mx-auto py-6 sm:py-10 space-y-10">
      <PageHeader
        eyebrow="Insights"
        title="How you study"
        description="Observed behaviour from your own sessions. Every value shows its sample size, or why it is missing."
      />

      <nav className="flex gap-6 border-b border-line -mt-4">
        {SECTIONS.map(s => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`pb-3 text-sm -mb-px border-b-2 transition-colors ${section === s.id ? "border-accent text-ink" : "border-transparent text-ink-faint hover:text-ink-muted"}`}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {normalised.excluded.length > 0 && (
        <p className="text-xs text-caution">{normalised.excluded.length} record(s) excluded from analytics: {normalised.excluded.slice(0, 3).map(e => `${e.id} (${e.detail})`).join("; ")}</p>
      )}

      {section === "overview" && (
        <div className="space-y-12">
          <div className="flex flex-wrap gap-x-12 gap-y-4">
            <Figure value={fmtH(summary.totalStudyMinutes)} label={`active study · ${summary.totalStints} sessions`} />
            <Figure value={formatMinutesShort(summary.averageStintMinutes)} label={summary.longestStintMinutes === null ? "average session" : `average session · longest ${formatMinutesShort(summary.longestStintMinutes)}`} />
            <Figure value={formatMinutesShort(summary.totalPitMinutes)} label={summary.pitStopEfficiency === null ? "paused" : `paused · ${summary.pitStopEfficiency}% of timed sessions was study`} />
            <Figure value={summary.focusAverage === null ? "—" : `${summary.focusAverage}`} label={`focus · ${summary.focusLabel.toLowerCase()}`} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <FiveAxisPentagon axes={axes} />
            <DailyStudyChart logs={dailyLogs} targetMinutes={data.settings.studyTargetMinutes} />
          </div>
          <SubjectDistributionChart subjects={subjectStats} />
          {!summary.hasEnoughData && (
            <Section title="Getting started">
              <p className="text-sm text-ink-muted">Log at least two sessions and the profile fills in.</p>
              <div className="flex gap-2 pt-2">
                <Button variant="primary" size="sm" onClick={onOpenStintSetup}>Start session</Button>
                <Button variant="quiet" size="sm" onClick={onOpenRetrospective}>Log past study</Button>
              </div>
            </Section>
          )}
        </div>
      )}

      {section === "investigations" && <Investigations data={data} stints={stints} events={data.events} />}

      {section === "experiments" && (
        <ExperimentsPanel experiments={data.experiments} stints={stints} onSave={onSaveExperiment} />
      )}
    </div>
  );
};

