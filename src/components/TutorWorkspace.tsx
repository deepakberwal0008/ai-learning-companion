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
  "Clarifying Question":
    "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20",
  "Hint 1": "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
  "Hint 2": "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  Redirect: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25",
  "Worked Solution":
    "bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-600/20",
  Summary:
    "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
};

const LABEL_STYLES: Record<
  UnderstandingLabel,
  { badge: string; banner: string; subtitle: string }
> = {
  "Demonstrated Understanding": {
    badge:
      "bg-emerald-100 text-emerald-900 ring-1 ring-inset ring-emerald-600/30",
    banner: "border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white",
    subtitle: "Solved independently without needing hints.",
  },
  Developing: {
    badge: "bg-sky-100 text-sky-900 ring-1 ring-inset ring-sky-600/30",
    banner: "border-sky-200 bg-gradient-to-br from-sky-50/90 to-white",
    subtitle: "Solved with guided hint support.",
  },
  "Getting Started": {
    badge: "bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-600/30",
    banner: "border-amber-200 bg-gradient-to-br from-amber-50/90 to-white",
    subtitle: "Reviewed the worked reference solution.",
  },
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
          data?.error ||
            "Something went wrong. Please try again or start a new run."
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-indigo-50/40 text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
                <path d="M11 8v6" />
                <path d="M8 11h6" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  The AI Learning Companion
                </h1>
                <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20 sm:inline-flex">
                  Teach, Don&apos;t Tell
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Guided Binary Search reasoning tutor · Concept-grounded &amp; Socratic
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartNewRun}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/30 disabled:opacity-50"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-slate-500"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Start New Run
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Persistent Practice Problem & Concept Card */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Practice Problem Card */}
          <section
            aria-label="Practice Problem"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm ring-1 ring-slate-900/[0.02]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Active Exercise
                </span>
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  Practice Problem
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-sm font-bold text-white shadow-xs">
                <span className="text-indigo-200 font-medium text-xs uppercase tracking-wide">
                  Target
                </span>
                <span className="font-mono text-base">
                  {CONCEPT_CARD.practiceProblem.target}
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Explain how Binary Search locates{" "}
              <strong className="font-semibold text-slate-900">
                {CONCEPT_CARD.practiceProblem.target}
              </strong>{" "}
              in this zero-indexed sorted array:
            </p>

            {/* Visual Array Strip */}
            <div
              className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-9 sm:gap-1.5"
              role="group"
              aria-label="Sorted array with indices"
            >
              {CONCEPT_CARD.practiceProblem.array.map((value, idx) => {
                const isFirst = idx === 0;
                const isLast =
                  idx === CONCEPT_CARD.practiceProblem.array.length - 1;
                return (
                  <div
                    key={idx}
                    className="group relative flex flex-col items-center rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/90 py-2.5 shadow-2xs transition hover:border-indigo-300 hover:shadow-xs"
                  >
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {value}
                    </span>
                    <span className="mt-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                      {idx}
                    </span>
                    {(isFirst || isLast) && (
                      <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-indigo-600">
                        {isFirst ? "low" : "high"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Required Points */}
            <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Your explanation should cover:
              </p>
              <ol className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                {CONCEPT_CARD.practiceProblem.requirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                      {idx + 1}
                    </span>
                    <span className="leading-snug">{req}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Concept Card Reference */}
          <section
            aria-label="Concept Card"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm ring-1 ring-slate-900/[0.02]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Reference Material
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  {CONCEPT_CARD.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNotes((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              >
                {showNotes ? "Hide notes" : "Show notes"}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`h-3.5 w-3.5 transition-transform ${
                    showNotes ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>

            {showNotes && (
              <div className="mt-4 space-y-4 text-sm text-slate-600">
                <div className="rounded-xl bg-indigo-50/60 p-3.5 ring-1 ring-inset ring-indigo-500/10">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                    Learning Objective
                  </h3>
                  <p className="mt-1 leading-relaxed text-slate-700">
                    {CONCEPT_CARD.learningObjective}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Algorithm Steps
                  </h3>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                    {CONCEPT_CARD.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Key Properties
                    </h3>
                    <div className="flex gap-1.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        Time: O(log n)
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        Space: O(1)
                      </span>
                    </div>
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-4 leading-relaxed">
                    {CONCEPT_CARD.importantPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
        </aside>

        {/* RIGHT COLUMN: Interactive Tutoring Workspace */}
        <section
          aria-label="Tutoring Session"
          className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-900/[0.02] lg:col-span-7"
        >
          {/* Rule Meter & 3-Turn Progress Bar */}
          <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Visual Turn Stepper */}
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Turn {runState.turnCount} of 3
                </span>
                <div
                  className="flex items-center gap-1.5"
                  aria-label={`Turn ${runState.turnCount} of 3`}
                >
                  {[1, 2, 3].map((stepNum) => {
                    const done = runState.turnCount >= stepNum;
                    const current =
                      !isCompleted && runState.turnCount + 1 === stepNum;
                    return (
                      <span
                        key={stepNum}
                        className={`h-2.5 w-7 rounded-full transition-all ${
                          done
                            ? "bg-indigo-600"
                            : current
                              ? "bg-indigo-200 ring-2 ring-indigo-500/30"
                              : "bg-slate-200"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Counters & Status */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-lg bg-white px-2.5 py-1 text-slate-700 ring-1 ring-inset ring-slate-200">
                  Hints: {runState.hintsUsed} / {maxAllowedHints}
                </span>
                <span className="rounded-lg bg-white px-2.5 py-1 text-slate-700 ring-1 ring-inset ring-slate-200">
                  Clarification: {runState.clarificationUsed ? 1 : 0} / 1
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                    isCompleted
                      ? "bg-slate-200/80 text-slate-700"
                      : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                  }`}
                >
                  {!isCompleted && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  {isCompleted ? "Completed" : "Active"}
                </span>
              </div>
            </div>
          </div>

          {fallbackActive && (
            <div
              role="status"
              className="border-b border-amber-200 bg-amber-50/90 px-5 py-2.5 text-xs font-medium text-amber-900"
            >
              Fallback Tutor Active: The primary AI provider was temporarily
              unavailable or unconfigured, so a Concept-Card-grounded fallback
              handled a response.
            </div>
          )}

          {/* Conversation Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6 max-h-[560px] min-h-[340px]">
            {/* Initial Tutor Greeting */}
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                AI
              </div>
              <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-slate-200/80 bg-slate-50/80 px-4 py-3.5 text-sm leading-relaxed text-slate-700 shadow-2xs">
                <p className="text-xs font-bold text-slate-900">AI Tutor</p>
                <p className="mt-1">
                  Walk me through how Binary Search finds target{" "}
                  <strong className="font-semibold text-slate-900">31</strong>{" "}
                  in{" "}
                  <code className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                    [3, 8, 12, 17, 23, 31, 38, 42, 56]
                  </code>
                  . Include your initial boundaries, each{" "}
                  <code className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                    mid
                  </code>{" "}
                  index and array value, how{" "}
                  <code className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                    low
                  </code>{" "}
                  or{" "}
                  <code className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                    high
                  </code>{" "}
                  updates, the final index, and how many middle elements were
                  inspected.
                </p>
              </div>
            </div>

            {runState.history.map((entry, index) => {
              const isLearner = entry.role === "learner";
              return (
                <div
                  key={index}
                  className={`flex items-start gap-3 ${
                    isLearner ? "flex-row-reverse" : ""
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isLearner
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200"
                    }`}
                  >
                    {isLearner ? "You" : "AI"}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-2xs ${
                      isLearner
                        ? "rounded-tr-sm bg-gradient-to-br from-indigo-600 to-indigo-700 text-white"
                        : "rounded-tl-sm border border-slate-200/80 bg-white text-slate-800"
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isLearner ? "text-indigo-100" : "text-slate-900"
                        }`}
                      >
                        {isLearner ? "Your Attempt" : "AI Tutor"}
                      </span>
                      {!isLearner && entry.tag && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            TAG_STYLES[entry.tag]
                          }`}
                        >
                          {entry.tag}
                        </span>
                      )}
                      {!isLearner && entry.isFallback && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/20">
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
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
                  AI
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-indigo-500 animate-bounce" />
                  <span>
                    Evaluating your reasoning against the Concept Card...
                  </span>
                </div>
              </div>
            )}

            {/* End-of-Run Understanding Summary */}
            {isCompleted && summary && (
              <div
                aria-label="Understanding Summary"
                className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
                  LABEL_STYLES[summary.label].banner
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Run Complete · Assessment
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">
                      Understanding Summary
                    </h3>
                    <p className="text-xs text-slate-600">
                      {LABEL_STYLES[summary.label].subtitle}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      LABEL_STYLES[summary.label].badge
                    }`}
                  >
                    {summary.label}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-700">
                  {summary.explanation}
                </p>

                {summary.revealWorkedSolution && (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                    <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      Reference Trace Table
                    </p>
                    <table className="w-full text-left text-xs text-slate-800">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Iter</th>
                          <th className="py-2 pr-3 font-semibold">Low</th>
                          <th className="py-2 pr-3 font-semibold">High</th>
                          <th className="py-2 pr-3 font-semibold">Mid</th>
                          <th className="py-2 pr-3 font-semibold">Array[Mid]</th>
                          <th className="py-2 font-semibold">Decision</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {CONCEPT_CARD.referenceTrace.map((row) => (
                          <tr key={row.iteration}>
                            <td className="py-2 pr-3 font-mono font-semibold">
                              {row.iteration}
                            </td>
                            <td className="py-2 pr-3 font-mono">{row.low}</td>
                            <td className="py-2 pr-3 font-mono">{row.high}</td>
                            <td className="py-2 pr-3 font-mono font-semibold text-indigo-700">
                              {row.mid}
                            </td>
                            <td className="py-2 pr-3 font-mono">
                              {row.arrayMid}
                            </td>
                            <td className="py-2 text-slate-700">
                              {row.decision}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-700">
                      <span>Target: 31</span>
                      <span>·</span>
                      <span>Found at index: 5</span>
                      <span>·</span>
                      <span>Middle elements inspected: 3</span>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/80 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                    Recommended Next Step
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-indigo-950">
                    {summary.nextStep}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleStartNewRun}
                  disabled={isLoading}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600/40 disabled:opacity-50"
                >
                  Start New Run
                </button>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>

          {/* Input Composer */}
          <div className="border-t border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
            {errorMsg && (
              <div
                role="alert"
                className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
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
                  : "Write your step-by-step Binary Search trace here (Cmd/Ctrl + Enter to submit)..."
              }
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-500"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => void submitAction("SHOW_SOLUTION")}
                disabled={isLoading || isCompleted}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 disabled:opacity-50"
              >
                Show Solution
              </button>

              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-slate-400 sm:inline">
                  ⌘ / Ctrl + Enter
                </span>
                <button
                  type="button"
                  onClick={() => void submitAction("SUBMIT")}
                  disabled={isLoading || isCompleted}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600/40 disabled:opacity-50"
                >
                  {isLoading ? "Evaluating..." : "Submit Attempt"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
