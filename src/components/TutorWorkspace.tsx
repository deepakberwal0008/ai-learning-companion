"use client";

import { useState, useRef, useEffect } from "react";
import BinarySearchVisualizer from "@/components/BinarySearchVisualizer";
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

const TRACE_TEMPLATE = `low = ?, high = ?
Iteration 1: mid = ?, array[mid] = ?, comparison & boundary update:
Iteration 2: mid = ?, array[mid] = ?, comparison & boundary update:
Iteration 3: mid = ?, array[mid] = ?
Final index: ?, middle elements inspected: ?`;

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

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
  const [fallbackActive, setFallbackActive] = useState(false);

  // Enhanced dynamic UI state
  const [darkMode, setDarkMode] = useState(true);
  const [conceptTab, setConceptTab] = useState<"notes" | "checkpoints">(
    "notes"
  );
  const [markedIndices, setMarkedIndices] = useState<number[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showVisualizer, setShowVisualizer] = useState(true);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const isCompleted = runState.status === "COMPLETED";
  const maxAllowedHints = runState.clarificationUsed ? 1 : 2;

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [runState.history.length, summary]);

  useEffect(() => {
    if (isCompleted) return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, runState.runId]);

  function toggleScratchMarker(idx: number) {
    setMarkedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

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
        setShowVisualizer(true);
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
      setMarkedIndices([]);
      setElapsedSeconds(0);
      setCopiedSummary(false);
    } catch {
      setErrorMsg("Network error while resetting the run. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopySummary() {
    if (!summary) return;
    const text = [
      `Understanding Level: ${summary.label}`,
      `Turns Used: ${runState.turnCount} / 3 | Hints Used: ${runState.hintsUsed}`,
      `Assessment: ${summary.explanation}`,
      `Recommended Next Step: ${summary.nextStep}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard API unavailable; ignore gracefully
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitAction("SUBMIT");
    }
  }

  const tagStyle = (tag: TutorTag) => {
    if (darkMode) {
      const map: Record<TutorTag, string> = {
        "Clarifying Question":
          "bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/30",
        "Hint 1": "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/30",
        "Hint 2": "bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/30",
        Redirect: "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30",
        "Worked Solution":
          "bg-slate-700/70 text-slate-200 ring-1 ring-slate-500/40",
        Summary:
          "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30",
      };
      return map[tag];
    }
    const lightMap: Record<TutorTag, string> = {
      "Clarifying Question":
        "bg-violet-50 text-violet-700 ring-1 ring-violet-600/20",
      "Hint 1": "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20",
      "Hint 2": "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20",
      Redirect: "bg-amber-50 text-amber-800 ring-1 ring-amber-600/25",
      "Worked Solution":
        "bg-slate-100 text-slate-800 ring-1 ring-slate-600/20",
      Summary: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
    };
    return lightMap[tag];
  };

  const labelStyle = (label: UnderstandingLabel) => {
    if (darkMode) {
      const map: Record<
        UnderstandingLabel,
        { badge: string; banner: string; subtitle: string }
      > = {
        "Demonstrated Understanding": {
          badge:
            "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40",
          banner:
            "border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 via-slate-900/90 to-slate-900/90",
          subtitle: "Solved independently without needing hints.",
        },
        Developing: {
          badge: "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40",
          banner:
            "border-cyan-500/30 bg-gradient-to-br from-cyan-950/50 via-slate-900/90 to-slate-900/90",
          subtitle: "Solved with progressive hint guidance.",
        },
        "Getting Started": {
          badge: "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40",
          banner:
            "border-amber-500/30 bg-gradient-to-br from-amber-950/40 via-slate-900/90 to-slate-900/90",
          subtitle: "Reviewed the worked reference solution.",
        },
      };
      return map[label];
    }
    const lightMap: Record<
      UnderstandingLabel,
      { badge: string; banner: string; subtitle: string }
    > = {
      "Demonstrated Understanding": {
        badge: "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-600/30",
        banner:
          "border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white",
        subtitle: "Solved independently without needing hints.",
      },
      Developing: {
        badge: "bg-sky-100 text-sky-900 ring-1 ring-sky-600/30",
        banner: "border-sky-200 bg-gradient-to-br from-sky-50/90 to-white",
        subtitle: "Solved with progressive hint guidance.",
      },
      "Getting Started": {
        badge: "bg-amber-100 text-amber-900 ring-1 ring-amber-600/30",
        banner: "border-amber-200 bg-gradient-to-br from-amber-50/90 to-white",
        subtitle: "Reviewed the worked reference solution.",
      },
    };
    return lightMap[label];
  };

  const cardSurface = darkMode
    ? "border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/30"
    : "border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-900/[0.02]";

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${
        darkMode
          ? "bg-[#060919] text-slate-100"
          : "bg-gradient-to-b from-slate-50 via-slate-50 to-indigo-50/40 text-slate-900"
      }`}
    >
      {/* Dynamic Ambient Background Glows */}
      {darkMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="animate-float-slow absolute -top-28 -left-24 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
          <div className="animate-float-slow absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl [animation-delay:4s]" />
          <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-violet-600/15 blur-3xl" />
        </div>
      )}

      {/* Top Glass Header */}
      <header
        className={`sticky top-0 z-20 border-b backdrop-blur-xl transition-colors ${
          darkMode
            ? "border-white/10 bg-[#080c21]/80"
            : "border-slate-200/80 bg-white/90"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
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
                <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                  The AI Learning Companion
                </h1>
                <span
                  className={`hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex ${
                    darkMode
                      ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30"
                      : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20"
                  }`}
                >
                  Teach, Don&apos;t Tell
                </span>
              </div>
              <p
                className={`text-xs ${
                  darkMode ? "text-slate-400" : "text-slate-500"
                }`}
              >
                Socratic Binary Search Tutor · Concept-Grounded Gemini AI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={
                darkMode ? "Switch to light mode" : "Switch to dark mode"
              }
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                darkMode
                  ? "border-white/15 bg-white/5 text-amber-300 hover:bg-white/10"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {darkMode ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={handleStartNewRun}
              disabled={isLoading}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 disabled:opacity-50 ${
                darkMode
                  ? "border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 focus:ring-cyan-400/40"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-indigo-600/30"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 opacity-75"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              Start New Run
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Practice Problem + Interactive Scratchpad + Concept Card */}
        <aside className="space-y-5 lg:col-span-5">
          <section
            aria-label="Practice Problem"
            className={`rounded-2xl border p-5 transition-colors ${cardSurface}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    darkMode ? "text-cyan-400" : "text-indigo-600"
                  }`}
                >
                  Active Challenge
                </span>
                <h2 className="text-lg font-bold tracking-tight">
                  Practice Problem
                </h2>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 py-1.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-100">
                  Target
                </span>
                <span className="font-mono text-base">
                  {CONCEPT_CARD.practiceProblem.target}
                </span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <p
                className={`text-sm ${
                  darkMode ? "text-slate-300" : "text-slate-600"
                }`}
              >
                Sorted array (tap tiles to mark while tracing):
              </p>
              {markedIndices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMarkedIndices([])}
                  className={`text-xs font-semibold transition ${
                    darkMode
                      ? "text-cyan-400 hover:text-cyan-300"
                      : "text-indigo-600 hover:text-indigo-800"
                  }`}
                >
                  Clear marks
                </button>
              )}
            </div>

            {/* Interactive Scratchpad Array Strip */}
            <div
              className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-9 sm:gap-1.5"
              role="group"
              aria-label="Sorted array with indices"
            >
              {CONCEPT_CARD.practiceProblem.array.map((value, idx) => {
                const isFirst = idx === 0;
                const isLast =
                  idx === CONCEPT_CARD.practiceProblem.array.length - 1;
                const isMarked = markedIndices.includes(idx);

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleScratchMarker(idx)}
                    aria-pressed={isMarked}
                    className={`group flex flex-col items-center rounded-xl border py-2.5 transition-all duration-200 hover:-translate-y-0.5 ${
                      isMarked
                        ? darkMode
                          ? "border-cyan-400 bg-cyan-500/20 text-white shadow-md shadow-cyan-500/20 ring-1 ring-cyan-400/50"
                          : "border-indigo-500 bg-indigo-50 text-indigo-950 shadow-xs ring-1 ring-indigo-500/40"
                        : darkMode
                          ? "border-white/10 bg-slate-950/60 text-slate-100 hover:border-cyan-400/50"
                          : "border-slate-200 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-300"
                    }`}
                  >
                    <span className="font-mono text-sm font-bold">{value}</span>
                    <span
                      className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        darkMode
                          ? "bg-white/5 text-slate-400"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      idx {idx}
                    </span>
                    {(isFirst || isLast) && (
                      <span
                        className={`mt-1 text-[9px] font-bold uppercase tracking-wider ${
                          darkMode ? "text-cyan-400" : "text-indigo-600"
                        }`}
                      >
                        {isFirst ? "low" : "high"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Required Points */}
            <div
              className={`mt-4 rounded-xl border p-4 ${
                darkMode
                  ? "border-white/10 bg-slate-950/50"
                  : "border-slate-200/80 bg-slate-50/80"
              }`}
            >
              <p
                className={`text-xs font-bold uppercase tracking-wider ${
                  darkMode ? "text-slate-400" : "text-slate-600"
                }`}
              >
                Your explanation should include:
              </p>
              <ol className="mt-2.5 space-y-2 text-sm">
                {CONCEPT_CARD.practiceProblem.requirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        darkMode
                          ? "bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/30"
                          : "bg-indigo-100 text-indigo-700"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`leading-snug ${
                        darkMode ? "text-slate-300" : "text-slate-700"
                      }`}
                    >
                      {req}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Concept Card with Tab Switcher */}
          <section
            aria-label="Concept Card"
            className={`rounded-2xl border p-5 transition-colors ${cardSurface}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    darkMode ? "text-violet-400" : "text-slate-400"
                  }`}
                >
                  Source of Truth
                </span>
                <h2 className="text-base font-bold">{CONCEPT_CARD.title}</h2>
              </div>

              <div
                className={`inline-flex rounded-xl p-1 ${
                  darkMode
                    ? "bg-slate-950/80 ring-1 ring-white/10"
                    : "bg-slate-100"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setConceptTab("notes")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    conceptTab === "notes"
                      ? darkMode
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-white text-slate-900 shadow-xs"
                      : darkMode
                        ? "text-slate-400 hover:text-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Learning Notes
                </button>
                <button
                  type="button"
                  onClick={() => setConceptTab("checkpoints")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    conceptTab === "checkpoints"
                      ? darkMode
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-white text-slate-900 shadow-xs"
                      : darkMode
                        ? "text-slate-400 hover:text-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Checkpoints
                </button>
              </div>
            </div>

            {conceptTab === "notes" ? (
              <div
                className={`mt-4 space-y-4 text-sm ${
                  darkMode ? "text-slate-300" : "text-slate-600"
                }`}
              >
                <div
                  className={`rounded-xl p-3.5 ring-1 ring-inset ${
                    darkMode
                      ? "bg-indigo-500/10 ring-indigo-400/20"
                      : "bg-indigo-50/60 ring-indigo-500/10"
                  }`}
                >
                  <h3
                    className={`text-xs font-bold uppercase tracking-wider ${
                      darkMode ? "text-indigo-300" : "text-indigo-800"
                    }`}
                  >
                    Learning Objective
                  </h3>
                  <p className="mt-1 leading-relaxed">
                    {CONCEPT_CARD.learningObjective}
                  </p>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      className={`text-xs font-bold uppercase tracking-wider ${
                        darkMode ? "text-slate-200" : "text-slate-700"
                      }`}
                    >
                      How Binary Search Works
                    </h3>
                    <div className="flex gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          darkMode
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        O(log n)
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          darkMode
                            ? "bg-violet-500/15 text-violet-300"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        O(1) space
                      </span>
                    </div>
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                    {CONCEPT_CARD.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm">
                <p
                  className={`text-xs ${
                    darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  A complete answer demonstrates understanding of these 5
                  checkpoints:
                </p>
                <ul className="space-y-2">
                  {CONCEPT_CARD.evaluationCheckpoints.map((cp, i) => (
                    <li
                      key={i}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                        darkMode
                          ? "border-white/10 bg-slate-950/50 text-slate-200"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span
                        className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                          darkMode ? "bg-cyan-400" : "bg-indigo-500"
                        }`}
                      />
                      <span>{cp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </aside>

        {/* RIGHT COLUMN: Dynamic Tutoring Workspace */}
        <section
          aria-label="Tutoring Session"
          className={`flex flex-col overflow-hidden rounded-2xl border transition-colors lg:col-span-7 ${cardSurface}`}
        >
          {/* Live Rule Meter + Visual Turn Progress + Run Timer */}
          <div
            className={`border-b px-5 py-3.5 ${
              darkMode
                ? "border-white/10 bg-slate-950/60"
                : "border-slate-200/80 bg-slate-50/70"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    darkMode ? "text-slate-300" : "text-slate-600"
                  }`}
                >
                  Turn {runState.turnCount} / 3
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
                        className={`h-2.5 w-8 rounded-full transition-all duration-300 ${
                          done
                            ? "bg-gradient-to-r from-cyan-400 to-indigo-500 shadow-xs shadow-cyan-500/40"
                            : current
                              ? darkMode
                                ? "bg-cyan-500/25 ring-1 ring-cyan-400/60"
                                : "bg-indigo-200 ring-2 ring-indigo-500/30"
                              : darkMode
                                ? "bg-white/10"
                                : "bg-slate-200"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span
                  className={`rounded-lg px-2.5 py-1 font-mono ${
                    darkMode
                      ? "bg-white/5 text-slate-300 ring-1 ring-white/10"
                      : "bg-white text-slate-700 ring-1 ring-slate-200"
                  }`}
                >
                  {formatElapsed(elapsedSeconds)}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 ${
                    darkMode
                      ? "bg-white/5 text-slate-200 ring-1 ring-white/10"
                      : "bg-white text-slate-700 ring-1 ring-slate-200"
                  }`}
                >
                  Hints: {runState.hintsUsed} / {maxAllowedHints}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 ${
                    darkMode
                      ? "bg-white/5 text-slate-200 ring-1 ring-white/10"
                      : "bg-white text-slate-700 ring-1 ring-slate-200"
                  }`}
                >
                  Clarification: {runState.clarificationUsed ? 1 : 0} / 1
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                    isCompleted
                      ? darkMode
                        ? "bg-white/10 text-slate-300"
                        : "bg-slate-200/80 text-slate-700"
                      : darkMode
                        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                        : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                  }`}
                >
                  {!isCompleted && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                  {isCompleted ? "Completed" : "Active"}
                </span>
              </div>
            </div>
          </div>

          {fallbackActive && (
            <div
              role="status"
              className={`border-b px-5 py-2.5 text-xs font-medium ${
                darkMode
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : "border-amber-200 bg-amber-50/90 text-amber-900"
              }`}
            >
              Fallback Tutor Active: The primary AI provider was temporarily
              unavailable or unconfigured, so a Concept-Card-grounded fallback
              handled a response.
            </div>
          )}

          {/* Conversation Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6 max-h-[580px] min-h-[340px]">
            {/* Initial Tutor Greeting */}
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 text-xs font-bold text-white shadow-sm">
                AI
              </div>
              <div
                className={`max-w-[90%] rounded-2xl rounded-tl-sm border px-4 py-3.5 text-sm leading-relaxed ${
                  darkMode
                    ? "border-white/10 bg-slate-950/60 text-slate-200"
                    : "border-slate-200/80 bg-slate-50/80 text-slate-700"
                }`}
              >
                <p
                  className={`text-xs font-bold ${
                    darkMode ? "text-cyan-300" : "text-slate-900"
                  }`}
                >
                  AI Tutor
                </p>
                <p className="mt-1">
                  Walk me through how Binary Search finds target{" "}
                  <strong>31</strong> in{" "}
                  <code
                    className={`rounded px-1.5 py-0.5 font-mono text-xs ${
                      darkMode
                        ? "bg-white/10 text-cyan-200"
                        : "bg-slate-200/70 text-slate-800"
                    }`}
                  >
                    [3, 8, 12, 17, 23, 31, 38, 42, 56]
                  </code>
                  . Include initial boundaries, each{" "}
                  <code
                    className={`rounded px-1.5 py-0.5 font-mono text-xs ${
                      darkMode
                        ? "bg-white/10 text-cyan-200"
                        : "bg-slate-200/70 text-slate-800"
                    }`}
                  >
                    mid
                  </code>{" "}
                  index &amp; element, boundary updates, final index, and number
                  of middle elements inspected.
                </p>
              </div>
            </div>

            {runState.history.map((entry, index) => {
              const isLearner = entry.role === "learner";
              return (
                <div
                  key={index}
                  className={`animate-fade-slide-up flex items-start gap-3 ${
                    isLearner ? "flex-row-reverse" : ""
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isLearner
                        ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm"
                        : "bg-gradient-to-br from-cyan-400 to-indigo-600 text-white shadow-sm"
                    }`}
                  >
                    {isLearner ? "You" : "AI"}
                  </div>

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      isLearner
                        ? "rounded-tr-sm bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-900/20"
                        : darkMode
                          ? "rounded-tl-sm border border-white/10 bg-slate-950/70 text-slate-100"
                          : "rounded-tl-sm border border-slate-200/80 bg-white text-slate-800 shadow-2xs"
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isLearner
                            ? "text-indigo-100"
                            : darkMode
                              ? "text-cyan-300"
                              : "text-slate-900"
                        }`}
                      >
                        {isLearner ? "Your Attempt" : "AI Tutor"}
                      </span>
                      {!isLearner && entry.tag && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tagStyle(
                            entry.tag
                          )}`}
                        >
                          {entry.tag}
                        </span>
                      )}
                      {!isLearner && entry.isFallback && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            darkMode
                              ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30"
                              : "bg-amber-100 text-amber-900 ring-1 ring-amber-600/20"
                          }`}
                        >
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
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 text-xs font-bold text-white">
                  AI
                </div>
                <div
                  className={`inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border px-4 py-3 text-sm ${
                    darkMode
                      ? "border-cyan-500/25 bg-slate-950/70 text-cyan-200"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                  <span>
                    Evaluating your reasoning against the Concept Card...
                  </span>
                </div>
              </div>
            )}

            {/* End-of-Run Understanding Summary + Post-Run Visual Playback */}
            {isCompleted && summary && (
              <div
                aria-label="Understanding Summary"
                className={`animate-fade-slide-up rounded-2xl border p-5 space-y-4 ${
                  labelStyle(summary.label).banner
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        darkMode ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      Run Complete · {formatElapsed(elapsedSeconds)}
                    </p>
                    <h3 className="text-lg font-bold">Understanding Summary</h3>
                    <p
                      className={`text-xs ${
                        darkMode ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {labelStyle(summary.label).subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                        labelStyle(summary.label).badge
                      }`}
                    >
                      {summary.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySummary()}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        darkMode
                          ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {copiedSummary ? "Copied!" : "Copy Summary"}
                    </button>
                  </div>
                </div>

                <p
                  className={`text-sm leading-relaxed ${
                    darkMode ? "text-slate-200" : "text-slate-700"
                  }`}
                >
                  {summary.explanation}
                </p>

                {/* Post-Run Interactive Visual Playback (No Spoilers During Active Turns) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        darkMode ? "text-cyan-300" : "text-indigo-700"
                      }`}
                    >
                      Visual Step-by-Step Replay
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowVisualizer((v) => !v)}
                      className={`text-xs font-semibold ${
                        darkMode
                          ? "text-slate-300 hover:text-white"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {showVisualizer ? "Hide visualizer" : "Show visualizer"}
                    </button>
                  </div>
                  {showVisualizer && (
                    <BinarySearchVisualizer dark={darkMode} />
                  )}
                </div>

                {summary.revealWorkedSolution && (
                  <div
                    className={`overflow-x-auto rounded-xl border p-4 ${
                      darkMode
                        ? "border-white/10 bg-slate-950/75"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <p
                      className={`mb-2.5 text-xs font-bold uppercase tracking-wider ${
                        darkMode ? "text-slate-400" : "text-slate-600"
                      }`}
                    >
                      Reference Trace Table
                    </p>
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr
                          className={`border-b ${
                            darkMode
                              ? "border-white/10 text-slate-400"
                              : "border-slate-200 text-slate-500"
                          }`}
                        >
                          <th className="py-2 pr-3 font-semibold">Iter</th>
                          <th className="py-2 pr-3 font-semibold">Low</th>
                          <th className="py-2 pr-3 font-semibold">High</th>
                          <th className="py-2 pr-3 font-semibold">Mid</th>
                          <th className="py-2 pr-3 font-semibold">
                            Array[Mid]
                          </th>
                          <th className="py-2 font-semibold">Decision</th>
                        </tr>
                      </thead>
                      <tbody
                        className={`divide-y ${
                          darkMode ? "divide-white/5" : "divide-slate-100"
                        }`}
                      >
                        {CONCEPT_CARD.referenceTrace.map((row) => (
                          <tr key={row.iteration}>
                            <td className="py-2 pr-3 font-mono font-semibold">
                              {row.iteration}
                            </td>
                            <td className="py-2 pr-3 font-mono">{row.low}</td>
                            <td className="py-2 pr-3 font-mono">{row.high}</td>
                            <td
                              className={`py-2 pr-3 font-mono font-semibold ${
                                darkMode ? "text-cyan-300" : "text-indigo-700"
                              }`}
                            >
                              {row.mid}
                            </td>
                            <td className="py-2 pr-3 font-mono">
                              {row.arrayMid}
                            </td>
                            <td className="py-2">{row.decision}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div
                      className={`mt-3 flex flex-wrap gap-3 border-t pt-2.5 text-xs font-semibold ${
                        darkMode
                          ? "border-white/10 text-slate-300"
                          : "border-slate-100 text-slate-700"
                      }`}
                    >
                      <span>Target: 31</span>
                      <span>·</span>
                      <span>Found at index: 5</span>
                      <span>·</span>
                      <span>Middle elements inspected: 3</span>
                    </div>
                  </div>
                )}

                <div
                  className={`rounded-xl border p-4 ${
                    darkMode
                      ? "border-indigo-400/25 bg-indigo-500/10"
                      : "border-indigo-200/80 bg-indigo-50/80"
                  }`}
                >
                  <p
                    className={`text-xs font-bold uppercase tracking-wider ${
                      darkMode ? "text-indigo-300" : "text-indigo-800"
                    }`}
                  >
                    Recommended Next Step
                  </p>
                  <p
                    className={`mt-1 text-sm leading-relaxed ${
                      darkMode ? "text-slate-100" : "text-indigo-950"
                    }`}
                  >
                    {summary.nextStep}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleStartNewRun}
                  disabled={isLoading}
                  className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:opacity-50"
                >
                  Start New Run
                </button>
              </div>
            )}

            <div ref={feedEndRef} />
          </div>

          {/* Input Composer */}
          <div
            className={`border-t p-4 sm:p-5 ${
              darkMode
                ? "border-white/10 bg-slate-950/60"
                : "border-slate-200/80 bg-slate-50/70"
            }`}
          >
            {errorMsg && (
              <div
                role="alert"
                className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  darkMode
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {errorMsg}
              </div>
            )}

            {!isCompleted && (
              <div className="mb-2 flex items-center justify-between gap-2">
                <span
                  className={`text-xs ${
                    darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Explain all iterations clearly, or use a blank trace template:
                </span>
                <button
                  type="button"
                  onClick={() => setInput(TRACE_TEMPLATE)}
                  disabled={isLoading || isCompleted}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                    darkMode
                      ? "border-white/10 bg-white/5 text-cyan-300 hover:bg-white/10"
                      : "border-slate-200 bg-white text-indigo-700 hover:bg-slate-100"
                  }`}
                >
                  Insert Trace Template
                </button>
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
              className={`w-full resize-none rounded-xl border px-4 py-3 text-sm transition focus:outline-none focus:ring-2 disabled:opacity-60 ${
                darkMode
                  ? "border-white/15 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:ring-cyan-400/20"
                  : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-indigo-500/20"
              }`}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => void submitAction("SHOW_SOLUTION")}
                disabled={isLoading || isCompleted}
                className={`rounded-xl border px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 disabled:opacity-50 ${
                  darkMode
                    ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 focus:ring-cyan-400/20"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-indigo-600/20"
                }`}
              >
                Show Solution
              </button>

              <div className="flex items-center gap-3">
                <span
                  className={`hidden text-xs sm:inline ${
                    darkMode ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  ⌘ / Ctrl + Enter
                </span>
                <button
                  type="button"
                  onClick={() => void submitAction("SUBMIT")}
                  disabled={isLoading || isCompleted}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:opacity-50"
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
