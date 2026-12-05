"use client";

import { useState, useRef, useEffect } from "react";
import { CONCEPT_CARD } from "@/lib/conceptCard";
import type {
  HistoryEntry,
  TutorTag,
  UnderstandingLabel,
} from "@/lib/sessionToken";

export interface ClientRunState {
  runId: string;
  turnCount: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  status: "ACTIVE" | "COMPLETED";
  label: UnderstandingLabel | null;
  history: HistoryEntry[];
}

interface TutorWorkspaceProps {
  initialStateToken: string;
  initialState: ClientRunState;
}

interface SummaryDetails {
  label: UnderstandingLabel;
  explanation: string;
  nextStep: string;
  revealWorkedSolution: boolean;
}

const TAG_STYLES: Record<TutorTag, string> = {
  "Clarifying Question": "bg-violet-100 text-violet-800 border-violet-200",
  "Hint 1": "bg-sky-100 text-sky-800 border-sky-200",
  "Hint 2": "bg-indigo-100 text-indigo-800 border-indigo-200",
  Redirect: "bg-amber-100 text-amber-800 border-amber-200",
  "Worked Solution": "bg-slate-200 text-slate-800 border-slate-300",
  Summary: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

const LABEL_STYLES: Record<UnderstandingLabel, string> = {
  "Demonstrated Understanding":
    "bg-emerald-100 text-emerald-900 border-emerald-300",
  Developing: "bg-sky-100 text-sky-900 border-sky-300",
  "Getting Started": "bg-amber-100 text-amber-900 border-amber-300",
};

export default function TutorWorkspace({
  initialStateToken,
  initialState,
}: TutorWorkspaceProps) {
  const [stateToken, setStateToken] = useState(initialStateToken);
  const [runState, setRunState] = useState<ClientRunState>(initialState);
  const [summary, setSummary] = useState<SummaryDetails | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(true);
  const [fallbackActive, setFallbackActive] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [runState.history.length, summary]);

  const isCompleted = runState.status === "COMPLETED";
  const maxAllowedHints = runState.clarificationUsed ? 1 : 2;

  async function submitAction(action: "SUBMIT" | "SHOW_SOLUTION") {
    if (isLoading || isCompleted) return;
    setIsLoading(true);
    setErrorMsg(null);

    const payloadMessage = action === "SHOW_SOLUTION" ? "" : input;

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateToken,
          message: payloadMessage,
          action,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error || "Something went wrong. Please try again or start a new run."
        );
        return;
      }

      setStateToken(data.stateToken);
      setRunState(data.state);
      if (data.isFallback) {
        setFallbackActive(true);
      }

      if (action === "SUBMIT") {
        setInput("");
      }

      if (data.state.status === "COMPLETED" && data.understandingLabel) {
        setSummary({
          label: data.understandingLabel,
          explanation:
            data.summaryExplanation ||
            "Run completed. Review the feedback above.",
          nextStep:
            data.nextStepRecommendation ||
            CONCEPT_CARD.extensions.absentTarget,
          revealWorkedSolution: Boolean(data.revealWorkedSolution),
        });
      }
    } catch {
      setErrorMsg(
        "Network error while contacting the tutor server. Please check your connection and try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleStartNewRun() {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/session", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg("Could not start a new run. Please refresh the page.");
        return;
      }
      setStateToken(data.stateToken);
      setRunState(data.state);
      setSummary(null);
      setInput("");
      setFallbackActive(false);
    } catch {
      setErrorMsg("Network error while resetting the run. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitAction("SUBMIT");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              Interactive AI Learning Companion
            </p>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Teach, Don&apos;t Tell — Binary Search Tutor
            </h1>
          </div>

          <button
            type="button"
            onClick={handleStartNewRun}
            disabled={isLoading}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:opacity-50"
          >
            Start New Run
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Always-visible Practice Problem & Concept Card */}
        <aside className="space-y-5 lg:col-span-5">
          <section
            aria-label="Practice Problem"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Practice Problem
              </h2>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-800 border border-indigo-200">
                Target: {CONCEPT_CARD.practiceProblem.target}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-700">
              Trace how Binary Search locates target{" "}
              <strong className="font-semibold text-slate-900">
                {CONCEPT_CARD.practiceProblem.target}
              </strong>{" "}
              in this 0-indexed sorted array:
            </p>

            <div
              className="mt-3 grid grid-cols-9 gap-1.5"
              role="group"
              aria-label="Sorted array with indices"
            >
              {CONCEPT_CARD.practiceProblem.array.map((value, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-2"
                >
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {value}
                  </span>
                  <span className="mt-0.5 font-mono text-[11px] text-slate-500">
                    idx {idx}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Your explanation should include:
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-sm text-slate-700">
                {CONCEPT_CARD.practiceProblem.requirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ol>
            </div>
          </section>

          <section
            aria-label="Concept Card"
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {CONCEPT_CARD.title}
              </h2>
              <button
                type="button"
                onClick={() => setShowNotes((v) => !v)}
                className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 focus:outline-none focus:underline"
              >
                {showNotes ? "Hide notes" : "Show notes"}
              </button>
            </div>

            {showNotes && (
              <div className="mt-3 space-y-3 text-sm text-slate-700">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Learning Objective
                  </h3>
                  <p className="mt-0.5">{CONCEPT_CARD.learningObjective}</p>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900">
                    How It Works
                  </h3>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    {CONCEPT_CARD.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div>
                  <h3 className="font-semibold text-slate-900">
                    Important Points
                  </h3>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {CONCEPT_CARD.importantPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
        </aside>

        {/* RIGHT COLUMN: Tutoring Workspace */}
        <section
          aria-label="Tutoring Session"
          className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-7"
        >
          {/* Live Rule Meter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-5 py-3 rounded-t-xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-slate-800">
                Turns: {runState.turnCount} / 3
              </span>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-slate-800">
                Hints: {runState.hintsUsed} / {maxAllowedHints}
              </span>
              <span className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-slate-800">
                Clarification: {runState.clarificationUsed ? 1 : 0} / 1
              </span>
            </div>

            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                isCompleted
                  ? "bg-slate-200 text-slate-800"
                  : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {isCompleted ? "Run Completed" : "Active Run"}
            </span>
          </div>

          {fallbackActive && (
            <div
              role="status"
              className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs font-medium text-amber-900"
            >
              Fallback Tutor Active: The primary AI provider was temporarily
              unavailable or unconfigured, so a Concept-Card-grounded fallback
              handled a response.
            </div>
          )}

          {/* Conversation Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-[540px] min-h-[300px]">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
              <p className="font-semibold text-slate-900">AI Tutor</p>
              <p className="mt-1">
                Walk me through how Binary Search finds target{" "}
                <strong>31</strong> in{" "}
                <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-xs">
                  [3, 8, 12, 17, 23, 31, 38, 42, 56]
                </code>
                . Include your initial boundaries, each{" "}
                <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-xs">
                  mid
                </code>{" "}
                and value, how boundaries update, the final index, and how many
                middle elements were inspected. You have up to 3 turns.
              </p>
            </div>

            {runState.history.map((entry, index) => {
              const isLearner = entry.role === "learner";
              return (
                <div
                  key={index}
                  className={`flex flex-col ${
                    isLearner ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      isLearner
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-900"
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isLearner ? "text-indigo-100" : "text-slate-700"
                        }`}
                      >
                        {isLearner ? "You" : "AI Tutor"}
                      </span>
                      {!isLearner && entry.tag && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            TAG_STYLES[entry.tag]
                          }`}
                        >
                          {entry.tag}
                        </span>
                      )}
                      {!isLearner && entry.isFallback && (
                        <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          Fallback Mode
                        </span>
                      )}
                    </div>
                    <p>{entry.text}</p>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  Evaluating your reasoning against the Concept Card...
                </div>
              </div>
            )}

            {/* End-of-Run Understanding Summary */}
            {isCompleted && summary && (
              <div
                aria-label="Understanding Summary"
                className="rounded-xl border-2 border-slate-300 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Understanding Summary
                  </h3>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold ${
                      LABEL_STYLES[summary.label]
                    }`}
                  >
                    {summary.label}
                  </span>
                </div>

                <p className="text-sm text-slate-700">{summary.explanation}</p>

                {summary.revealWorkedSolution && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                      Reference Trace Table
                    </p>
                    <table className="w-full text-left text-xs text-slate-800">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-600">
                          <th className="py-1.5 pr-3">Iter</th>
                          <th className="py-1.5 pr-3">Low</th>
                          <th className="py-1.5 pr-3">High</th>
                          <th className="py-1.5 pr-3">Mid</th>
                          <th className="py-1.5 pr-3">Array[Mid]</th>
                          <th className="py-1.5">Decision</th>
                        </tr>
                      </thead>
                      <tbody>
                        {CONCEPT_CARD.referenceTrace.map((row) => (
                          <tr
                            key={row.iteration}
                            className="border-b border-slate-200 last:border-0"
                          >
                            <td className="py-1.5 pr-3 font-mono">
                              {row.iteration}
                            </td>
                            <td className="py-1.5 pr-3 font-mono">{row.low}</td>
                            <td className="py-1.5 pr-3 font-mono">
                              {row.high}
                            </td>
                            <td className="py-1.5 pr-3 font-mono">{row.mid}</td>
                            <td className="py-1.5 pr-3 font-mono">
                              {row.arrayMid}
                            </td>
                            <td className="py-1.5">{row.decision}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-2 text-xs font-medium text-slate-700">
                      Final result: Found at index 5 · Middle elements inspected: 3
                    </p>
                  </div>
                )}

                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-800">
                    Recommended Next Step
                  </p>
                  <p className="mt-1 text-sm text-indigo-950">
                    {summary.nextStep}
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleStartNewRun}
                    disabled={isLoading}
                    className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:opacity-50"
                  >
                    Start New Run
                  </button>
                </div>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>

          {/* Input Composer */}
          <div className="border-t border-slate-200 bg-slate-50/70 p-4 rounded-b-xl">
            {errorMsg && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            <label htmlFor="learner-attempt" className="sr-only">
              Your Binary Search explanation
            </label>
            <textarea
              id="learner-attempt"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || isCompleted}
              placeholder={
                isCompleted
                  ? "This run has finished. Click Start New Run to begin a fresh attempt."
                  : "Explain your Binary Search trace here (Cmd/Ctrl + Enter to submit)..."
              }
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:bg-slate-100 disabled:text-slate-500"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void submitAction("SHOW_SOLUTION")}
                disabled={isLoading || isCompleted}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:opacity-50"
              >
                Show Solution
              </button>

              <button
                type="button"
                onClick={() => void submitAction("SUBMIT")}
                disabled={isLoading || isCompleted}
                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 disabled:opacity-50"
              >
                {isLoading ? "Submitting..." : "Submit Attempt"}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
