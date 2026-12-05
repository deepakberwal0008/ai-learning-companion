"use client";

import type { CheckpointId, UnderstandingLabel } from "@/lib/sessionToken";

export interface CompletedRunRecord {
  runId: string;
  completedAt: string;
  durationSeconds: number;
  turnCount: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  label: UnderstandingLabel;
  detectedGap: string | null;
  nextStep: string;
  demonstratedCheckpoints: CheckpointId[];
  usedFallback: boolean;
}

interface ActivityDashboardProps {
  dark?: boolean;
  records: CompletedRunRecord[];
  currentTurnCount: number;
  currentHintsUsed: number;
  currentStatus: "ACTIVE" | "COMPLETED";
  onClearHistory: () => void;
  onStartNewRun: () => void;
  onBackToTutor: () => void;
}

const CHECKPOINT_NAMES: Array<{ id: CheckpointId; label: string }> = [
  { id: "SORTED_INPUT", label: "Why sorted input is required" },
  { id: "MID_FORMULA", label: "Middle index calculation" },
  { id: "HALF_ELIMINATION", label: "Half-range elimination" },
  { id: "BOUNDARY_UPDATES", label: "low & high boundary updates" },
  { id: "TERMINATION", label: "Termination condition" },
];

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function ActivityDashboard({
  dark = true,
  records,
  currentTurnCount,
  currentHintsUsed,
  currentStatus,
  onClearHistory,
  onStartNewRun,
  onBackToTutor,
}: ActivityDashboardProps) {
  const totalRuns = records.length;
  const demonstratedCount = records.filter(
    (r) => r.label === "Demonstrated Understanding"
  ).length;
  const developingCount = records.filter(
    (r) => r.label === "Developing"
  ).length;
  const gettingStartedCount = records.filter(
    (r) => r.label === "Getting Started"
  ).length;

  const avgTurns =
    totalRuns > 0
      ? (records.reduce((acc, r) => acc + r.turnCount, 0) / totalRuns).toFixed(
          1
        )
      : "—";
  const avgHints =
    totalRuns > 0
      ? (records.reduce((acc, r) => acc + r.hintsUsed, 0) / totalRuns).toFixed(
          1
        )
      : "—";
  const avgSeconds =
    totalRuns > 0
      ? Math.round(
          records.reduce((acc, r) => acc + r.durationSeconds, 0) / totalRuns
        )
      : 0;

  const uniqueCheckpoints = new Set<CheckpointId>();
  for (const r of records) {
    for (const cp of r.demonstratedCheckpoints) {
      uniqueCheckpoints.add(cp);
    }
  }

  const bestLabel: UnderstandingLabel | "No runs yet" =
    demonstratedCount > 0
      ? "Demonstrated Understanding"
      : developingCount > 0
        ? "Developing"
        : gettingStartedCount > 0
          ? "Getting Started"
          : "No runs yet";

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      note: "Anonymous local session telemetry (no personal data stored).",
      summary: {
        totalCompletedRuns: totalRuns,
        demonstratedUnderstandingRuns: demonstratedCount,
        developingRuns: developingCount,
        gettingStartedRuns: gettingStartedCount,
        checkpointsEvidencedCount: uniqueCheckpoints.size,
      },
      runs: records,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "binary-search-learning-activity.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const surface = dark
    ? "border-white/10 bg-slate-900/75 backdrop-blur-xl text-slate-100 shadow-2xl shadow-black/40"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";

  const subCard = dark
    ? "border-white/10 bg-slate-950/60"
    : "border-slate-200 bg-slate-50/80";

  return (
    <div className="animate-fade-slide-up space-y-5">
      {/* Header Banner */}
      <div className={`rounded-2xl border p-5 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                dark ? "text-cyan-400" : "text-indigo-600"
              }`}
            >
              Anonymous Local Telemetry · Zero Personal Data
            </span>
            <h2 className="text-xl font-bold tracking-tight">
              Learner Progress &amp; Activity Dashboard
            </h2>
            <p
              className={`mt-0.5 text-xs ${
                dark ? "text-slate-400" : "text-slate-500"
              }`}
            >
              Tracks multi-run understanding progression, Concept Card
              checkpoints evidenced, and turn/hint efficiency across independent
              runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {totalRuns > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    dark
                      ? "border-white/15 bg-white/5 text-cyan-300 hover:bg-white/10"
                      : "border-slate-200 bg-white text-indigo-700 hover:bg-slate-50"
                  }`}
                >
                  Export Report
                </button>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    dark
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                      : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  }`}
                >
                  Clear Log
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onBackToTutor}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-110"
            >
              Back to Tutor
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className={`rounded-xl border p-3.5 ${subCard}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Completed Runs
            </p>
            <p className="mt-1 font-mono text-2xl font-bold">{totalRuns}</p>
            <p className="mt-0.5 text-[11px] opacity-65">
              Current run:{" "}
              {currentStatus === "ACTIVE"
                ? `Turn ${currentTurnCount}/3 · ${currentHintsUsed} hints`
                : "Completed"}
            </p>
          </div>

          <div className={`rounded-xl border p-3.5 ${subCard}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Checkpoints Shown
            </p>
            <p className="mt-1 font-mono text-2xl font-bold">
              {uniqueCheckpoints.size}{" "}
              <span className="text-sm font-normal opacity-60">/ 5</span>
            </p>
            <p className="mt-0.5 text-[11px] opacity-65">
              Evidence-backed only
            </p>
          </div>

          <div className={`rounded-xl border p-3.5 ${subCard}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Avg Turns / Hints
            </p>
            <p className="mt-1 font-mono text-2xl font-bold">
              {avgTurns}{" "}
              <span className="text-sm font-normal opacity-60">
                / {avgHints}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] opacity-65">
              Avg duration: {totalRuns > 0 ? formatDuration(avgSeconds) : "—"}
            </p>
          </div>

          <div className={`rounded-xl border p-3.5 ${subCard}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Highest Tier
            </p>
            <p className="mt-1 text-sm font-bold leading-snug text-cyan-300">
              {bestLabel}
            </p>
            <p className="mt-0.5 text-[11px] opacity-65">
              Independent runs: {demonstratedCount}
            </p>
          </div>
        </div>
      </div>

      {/* Understanding Breakdown + Checkpoint Evidence */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className={`rounded-2xl border p-5 ${surface}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
            Understanding Level Breakdown
          </h3>
          <div className="mt-4 space-y-3.5 text-xs">
            {[
              {
                label: "Demonstrated Understanding",
                count: demonstratedCount,
                bar: "from-emerald-400 to-teal-500",
                note: "Solved before receiving any hint",
              },
              {
                label: "Developing",
                count: developingCount,
                bar: "from-cyan-400 to-indigo-500",
                note: "Solved after 1 or 2 progressive hints",
              },
              {
                label: "Getting Started",
                count: gettingStartedCount,
                bar: "from-amber-400 to-orange-500",
                note: "Required the worked solution",
              },
            ].map((item) => {
              const widthPct =
                totalRuns > 0 ? Math.round((item.count / totalRuns) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between font-semibold">
                    <span>{item.label}</span>
                    <span className="font-mono">
                      {item.count} {item.count === 1 ? "run" : "runs"}
                    </span>
                  </div>
                  <div
                    className={`h-2 w-full overflow-hidden rounded-full ${
                      dark ? "bg-white/10" : "bg-slate-200"
                    }`}
                  >
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${item.bar} transition-all duration-500`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] opacity-60">{item.note}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`rounded-2xl border p-5 ${surface}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
            Concept Checkpoint Evidence Log
          </h3>
          <ul className="mt-4 space-y-2 text-xs">
            {CHECKPOINT_NAMES.map((cp) => {
              const hitCount = records.filter((r) =>
                r.demonstratedCheckpoints.includes(cp.id)
              ).length;
              const evidenced = hitCount > 0;
              return (
                <li
                  key={cp.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    evidenced
                      ? dark
                        ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-100"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : subCard
                  }`}
                >
                  <span className="font-medium">{cp.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                      evidenced
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "opacity-50"
                    }`}
                  >
                    {evidenced ? `${hitCount}x shown` : "Not yet"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className={`rounded-2xl border p-5 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
            Session Activity Log
          </h3>
          {totalRuns === 0 && (
            <button
              type="button"
              onClick={onStartNewRun}
              className="text-xs font-semibold text-cyan-400 hover:underline"
            >
              Complete a run in AI Tutor to see entries →
            </button>
          )}
        </div>

        {totalRuns === 0 ? (
          <div
            className={`mt-4 rounded-xl border border-dashed p-8 text-center text-sm opacity-70 ${
              dark ? "border-white/15" : "border-slate-300"
            }`}
          >
            No completed runs logged yet in this browser. Submit an attempt or
            click <strong>Show Solution</strong> in the AI Tutor tab to record
            your first activity entry.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {records.map((rec, idx) => {
              const badgeColor =
                rec.label === "Demonstrated Understanding"
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                  : rec.label === "Developing"
                    ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/30"
                    : "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30";
              return (
                <div
                  key={rec.runId}
                  className={`rounded-xl border p-4 text-xs space-y-2 ${subCard}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold opacity-65">
                        Run #{records.length - idx}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${badgeColor}`}
                      >
                        {rec.label}
                      </span>
                      {rec.usedFallback && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                          Fallback
                        </span>
                      )}
                    </div>

                    <span className="font-mono opacity-65">
                      {new Date(rec.completedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {formatDuration(rec.durationSeconds)} · Turns{" "}
                      {rec.turnCount}/3 · Hints {rec.hintsUsed}
                      {rec.clarificationUsed ? " · Clarified" : ""}
                    </span>
                  </div>

                  {rec.detectedGap && (
                    <p className="opacity-85">
                      <strong>Observed Gap:</strong> {rec.detectedGap}
                    </p>
                  )}
                  <p className="opacity-75">
                    <strong>Next Step:</strong> {rec.nextStep}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
