"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import ActivityDashboard, {
  type CompletedRunRecord,
} from "@/components/ActivityDashboard";
import BinarySearchVisualizer from "@/components/BinarySearchVisualizer";
import CodeSandboxStretch from "@/components/CodeSandboxStretch";
import {
  BottomLearningBento,
  RightCommandRail,
} from "@/components/CompanionExtras";
import {
  Compact3DGeometryStrip,
  Floating3DSideShapes,
} from "@/components/Floating3DShapes";
import StudySpace from "@/components/StudySpace";
import {
  CONCEPT_CARD,
  getProblemSet,
  PROBLEM_SETS,
} from "@/lib/conceptCard";
import type {
  CheckpointId,
  HistoryEntry,
  TutorTag,
  UnderstandingLabel,
} from "@/lib/sessionToken";

export interface ClientRunState {
  runId: string;
  problemId?: string;
  turnCount: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  status: "ACTIVE" | "COMPLETED";
  label: UnderstandingLabel | null;
  demonstratedCheckpoints?: CheckpointId[];
  lastClassification?: string | null;
  lastRuleDecision?: string | null;
  history: HistoryEntry[];
}

const CHECKPOINT_LABELS: Array<{ id: CheckpointId; short: string }> = [
  { id: "SORTED_INPUT", short: "Sorted Input" },
  { id: "MID_FORMULA", short: "Mid Formula" },
  { id: "HALF_ELIMINATION", short: "Half Elimination" },
  { id: "BOUNDARY_UPDATES", short: "Low/High Updates" },
  { id: "TERMINATION", short: "Termination" },
];

interface TutorWorkspaceProps {
  initialStateToken: string;
  initialState: ClientRunState;
}

interface SummaryDetails {
  label: UnderstandingLabel;
  explanation: string;
  nextStep: string;
  detectedGap: string | null;
  revealWorkedSolution: boolean;
}

const ACTIVITY_KEY = "ai_tutor_activity_v1";
const EMPTY_ACTIVITY: CompletedRunRecord[] = [];
const activityListeners = new Set<() => void>();
let cachedRawActivity: string | null | undefined;
let cachedParsedActivity: CompletedRunRecord[] = EMPTY_ACTIVITY;

function subscribeActivity(cb: () => void) {
  activityListeners.add(cb);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", cb);
  }
  return () => {
    activityListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", cb);
    }
  };
}

function getActivitySnapshot(): CompletedRunRecord[] {
  if (typeof window === "undefined") return EMPTY_ACTIVITY;
  try {
    const raw = window.localStorage.getItem(ACTIVITY_KEY);
    if (raw !== cachedRawActivity) {
      cachedRawActivity = raw;
      const parsed = raw ? JSON.parse(raw) : [];
      cachedParsedActivity = Array.isArray(parsed) ? parsed : EMPTY_ACTIVITY;
    }
    return cachedParsedActivity;
  } catch {
    return EMPTY_ACTIVITY;
  }
}

function getActivityServerSnapshot(): CompletedRunRecord[] {
  return EMPTY_ACTIVITY;
}

function saveActivityRecord(record: CompletedRunRecord) {
  const current = getActivitySnapshot();
  if (current.some((r) => r.runId === record.runId)) return;
  const updated = [record, ...current].slice(0, 30);
  try {
    window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(updated));
    cachedRawActivity = undefined;
  } catch {
    // Ignore storage quota errors
  }
  activityListeners.forEach((cb) => cb());
}

function clearStoredActivity() {
  try {
    window.localStorage.removeItem(ACTIVITY_KEY);
    cachedRawActivity = undefined;
  } catch {
    // Ignore storage errors
  }
  activityListeners.forEach((cb) => cb());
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

function renderFormattedText(text: string, dark: boolean) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          className={`mx-0.5 rounded px-1.5 py-0.5 font-mono text-xs ${dark
              ? "bg-white/10 text-cyan-200"
              : "bg-slate-200/70 text-slate-900"
            }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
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
  const [workspaceMode, setWorkspaceMode] = useState<
    "tutor" | "study" | "activity" | "sandbox"
  >("tutor");
  const [swapDirection, setSwapDirection] = useState<"forward" | "backward">(
    "forward"
  );
  const switchWorkspaceMode = (
    nextMode: "tutor" | "study" | "activity" | "sandbox"
  ) => {
    if (nextMode === workspaceMode) return;
    const order = ["tutor", "study", "activity", "sandbox"] as const;
    setSwapDirection(
      order.indexOf(nextMode) >= order.indexOf(workspaceMode)
        ? "forward"
        : "backward"
    );
    setWorkspaceMode(nextMode);
  };
  const activityRecords = useSyncExternalStore(
    subscribeActivity,
    getActivitySnapshot,
    getActivityServerSnapshot
  );
  const [conceptTab, setConceptTab] = useState<"notes" | "checkpoints">(
    "notes"
  );
  const [showArchitectureModal, setShowArchitectureModal] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  // Interactive Pointer Workbench (user-controlled, zero spoilers)
  const [pointerBrush, setPointerBrush] = useState<"low" | "mid" | "high">(
    "mid"
  );
  const [pinLow, setPinLow] = useState<number | null>(null);
  const [pinMid, setPinMid] = useState<number | null>(null);
  const [pinHigh, setPinHigh] = useState<number | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showVisualizer, setShowVisualizer] = useState(true);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const activeProblem = getProblemSet(runState.problemId);
  const isCompleted = runState.status === "COMPLETED";
  const maxAllowedHints = runState.clarificationUsed ? 1 : 2;

  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;
    if (runState.history.length === 0 && !isLoading) return;
    // Scroll only inside the chat container (never shift the outer page viewport)
    if (!isCompleted) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    } else {
      // On completion, smoothly reveal the top of the latest tutor response / summary
      container.scrollTo({
        top: Math.max(0, container.scrollHeight - container.clientHeight),
        behavior: "smooth",
      });
    }
  }, [runState.history.length, isLoading, isCompleted]);

  useEffect(() => {
    if (isCompleted) return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, runState.runId]);

  function handleArrayTileClick(idx: number) {
    if (pointerBrush === "low") {
      setPinLow((prev) => (prev === idx ? null : idx));
    } else if (pointerBrush === "mid") {
      setPinMid((prev) => (prev === idx ? null : idx));
    } else {
      setPinHigh((prev) => (prev === idx ? null : idx));
    }
  }

  function clearPointers() {
    setPinLow(null);
    setPinMid(null);
    setPinHigh(null);
  }

  function appendPointersToDraft() {
    const pieces: string[] = [];
    if (pinLow !== null) pieces.push(`low = ${pinLow}`);
    if (pinHigh !== null) pieces.push(`high = ${pinHigh}`);
    if (pinMid !== null) {
      pieces.push(
        `mid = ${pinMid} (array[${pinMid}] = ${activeProblem.array[pinMid]})`
      );
    }
    if (pieces.length === 0) return;
    const snippet = pieces.join(", ");
    setInput((prev) => (prev.trim() ? `${prev.trim()}\n${snippet}` : snippet));
  }

  function handleInsertSnippet(snippet: string) {
    if (isCompleted || workspaceMode !== "tutor") return;
    setInput((prev) => (prev.trim() ? `${prev.trim()}\n${snippet}` : snippet));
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
        const completedSummary: SummaryDetails = {
          label: data.understandingLabel,
          explanation:
            data.summaryExplanation ||
            "Run completed. Review the feedback above.",
          nextStep:
            data.nextStepRecommendation ||
            CONCEPT_CARD.extensions.absentTarget,
          detectedGap: data.detectedGap || null,
          revealWorkedSolution: Boolean(data.revealWorkedSolution),
        };
        setSummary(completedSummary);
        setShowVisualizer(true);

        saveActivityRecord({
          runId: data.state.runId,
          completedAt: new Date().toISOString(),
          durationSeconds: elapsedSeconds,
          turnCount: data.state.turnCount,
          hintsUsed: data.state.hintsUsed,
          clarificationUsed: Boolean(data.state.clarificationUsed),
          label: data.understandingLabel,
          detectedGap: data.detectedGap || null,
          nextStep: completedSummary.nextStep,
          demonstratedCheckpoints: data.state.demonstratedCheckpoints ?? [],
          usedFallback: Boolean(data.isFallback) || fallbackActive,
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

  async function handleStartNewRun(problemIdOverride?: string) {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);
    const targetProblemId = problemIdOverride ?? activeProblem.id;

    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId: targetProblemId }),
      });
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
      clearPointers();
      setElapsedSeconds(0);
      setCopiedSummary(false);
      switchWorkspaceMode("tutor");
    } catch {
      setErrorMsg("Network error while resetting the run. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleClearActivityHistory() {
    clearStoredActivity();
  }

  async function handleCopySummary() {
    if (!summary) return;
    const text = [
      `Understanding Level: ${summary.label}`,
      `Turns Used: ${runState.turnCount} / 3 | Hints Used: ${runState.hintsUsed}`,
      summary.detectedGap ? `Observed Gap: ${summary.detectedGap}` : null,
      `Assessment: ${summary.explanation}`,
      `Recommended Next Step: ${summary.nextStep}`,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard unavailable; ignore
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
    ? "border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-2xl shadow-black/40"
    : "border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-900/[0.02]";

  const hasRangePins =
    pinLow !== null && pinHigh !== null && pinLow <= pinHigh;

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${darkMode
          ? "bg-[#050816] bg-dot-grid text-slate-100"
          : "bg-gradient-to-b from-slate-50 via-slate-50 to-indigo-50/40 text-slate-900"
        }`}
    >
      {/* Dynamic Ambient Background Glows & Floating Concept Tokens */}
      {darkMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="animate-orbit-a absolute -top-24 -left-20 h-[440px] w-[440px] rounded-full bg-indigo-600/30 blur-3xl" />
          <div className="animate-orbit-b absolute top-1/3 -right-20 h-[440px] w-[440px] rounded-full bg-cyan-500/25 blur-3xl" />
          <div className="animate-orbit-a absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-violet-600/25 blur-3xl [animation-delay:3s]" />

          <span className="animate-float-token absolute top-24 left-[6%] hidden rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] text-cyan-300/45 lg:block">
            mid = floor((low + high) / 2)
          </span>
          <span className="animate-float-token absolute top-44 right-[7%] hidden rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] text-indigo-300/45 [animation-delay:1.8s] lg:block">
            O(log n)
          </span>
          <span className="animate-float-token absolute bottom-20 left-[12%] hidden rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1 font-mono text-[11px] text-violet-300/40 [animation-delay:3.2s] lg:block">
            low = mid + 1
          </span>
          <span className="animate-float-token absolute bottom-28 right-[10%] hidden rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300/40 [animation-delay:4.1s] lg:block">
            high = mid - 1
          </span>
        </div>
      )}

      {/* 3D Rotating Geometric Side Elements (Cube, Nested Squares, Pyramid, Orbit) */}
      <Floating3DSideShapes dark={darkMode} />

      {/* Top Glass Header */}
      <header
        className={`sticky top-0 z-20 border-b backdrop-blur-xl transition-colors ${darkMode
            ? "border-white/10 bg-[#070b1e]/85"
            : "border-slate-200/80 bg-white/90"
          }`}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30 animate-gradient-flow">
              <span
                aria-hidden="true"
                className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 opacity-35 blur-xs animate-pulse"
              />
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="relative h-5 w-5"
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
                <h1 className="text-base font-bold tracking-tight sm:text-xl">
                  The AI Learning Companion
                </h1>
                <span
                  className={`hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex ${darkMode
                      ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30"
                      : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20"
                    }`}
                >
                  Teach, Don&apos;t Tell
                </span>
              </div>
              <p
                className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
              >
                Socratic Binary Search Tutor · Powered by Gemini AI
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Animated Heading Section Switcher */}
            <div
              role="tablist"
              aria-label="Heading Sections"
              className={`relative grid grid-cols-4 rounded-xl p-1 ${darkMode
                  ? "bg-slate-950/90 ring-1 ring-white/10"
                  : "bg-slate-100"
                }`}
            >
              {/* Sliding Glowing Active Pill Indicator */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 shadow-md shadow-cyan-500/25 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: `translateX(${
                    (["tutor", "study", "activity", "sandbox"] as const).indexOf(
                      workspaceMode
                    ) * 100
                  }%)`,
                }}
              />
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "tutor"}
                onClick={() => switchWorkspaceMode("tutor")}
                className={`relative z-10 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-200 ${workspaceMode === "tutor"
                    ? "text-white scale-[1.02]"
                    : darkMode
                      ? "text-slate-400 hover:text-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                AI Tutor
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "study"}
                onClick={() => switchWorkspaceMode("study")}
                className={`relative z-10 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-200 ${workspaceMode === "study"
                    ? "text-white scale-[1.02]"
                    : darkMode
                      ? "text-slate-400 hover:text-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Study Space
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "activity"}
                onClick={() => switchWorkspaceMode("activity")}
                className={`relative z-10 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-200 ${workspaceMode === "activity"
                    ? "text-white scale-[1.02]"
                    : darkMode
                      ? "text-slate-400 hover:text-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Activity{activityRecords.length > 0 ? ` (${activityRecords.length})` : ""}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "sandbox"}
                onClick={() => switchWorkspaceMode("sandbox")}
                className={`relative z-10 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-200 ${workspaceMode === "sandbox"
                    ? "text-white scale-[1.02]"
                    : darkMode
                      ? "text-slate-400 hover:text-slate-200"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Code Sandbox
              </button>
            </div>

            {/* AI Inspector (Judge Telemetry) Toggle */}
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              aria-pressed={showInspector}
              title="Toggle live AI classification, rule guard, and checkpoint telemetry"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${showInspector
                  ? darkMode
                    ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200 shadow-xs"
                    : "border-indigo-500 bg-indigo-50 text-indigo-800"
                  : darkMode
                    ? "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${showInspector ? "bg-cyan-400 animate-pulse" : "bg-slate-400"
                  }`}
              />
              Inspector
            </button>

            {/* Architecture Info Button */}
            <button
              type="button"
              onClick={() => setShowArchitectureModal(true)}
              aria-label="How this tutor works"
              title="Architecture & Tutoring Rules"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-bold transition ${darkMode
                  ? "border-white/15 bg-white/5 text-cyan-300 hover:bg-white/10"
                  : "border-slate-200 bg-white text-indigo-700 hover:bg-slate-100"
                }`}
            >
              ?
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={
                darkMode ? "Switch to light mode" : "Switch to dark mode"
              }
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${darkMode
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
              onClick={() => void handleStartNewRun()}
              disabled={isLoading}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 disabled:opacity-50 sm:text-sm ${darkMode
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

      <main className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 gap-5 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN: Practice Problem + Interactive Pointer Workbench + Concept Card */}
        <aside className="space-y-5 lg:col-span-5 xl:col-span-4">
          <section
            key={activeProblem.id}
            aria-label="Practice Problem"
            className={`animate-problem-swap rounded-2xl border p-5 transition-colors ${cardSurface}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${darkMode ? "text-cyan-400" : "text-indigo-600"
                    }`}
                >
                  Active Challenge
                </span>
                <h2 className="text-lg font-bold tracking-tight">
                  Practice Problem
                </h2>
              </div>

              <div className="animate-gradient-flow relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-violet-600 px-3.5 py-1.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
                <span
                  aria-hidden="true"
                  className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                />
                <span className="relative text-[11px] font-semibold uppercase tracking-wider text-cyan-100">
                  Target
                </span>
                <span className="relative font-mono text-base">
                  {activeProblem.target}
                </span>
              </div>
            </div>

            {/* Problem Set Switcher (4 interactive Binary Search challenges) */}
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={`font-bold uppercase tracking-wider ${
                    darkMode ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Problem Set ({PROBLEM_SETS.length} challenges)
                </span>
                <span className="font-mono opacity-65">
                  {activeProblem.title}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PROBLEM_SETS.map((ps) => {
                  const selected = ps.id === activeProblem.id;
                  return (
                    <button
                      key={ps.id}
                      type="button"
                      disabled={isLoading}
                      onClick={() => {
                        if (!selected) void handleStartNewRun(ps.id);
                      }}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-semibold transition disabled:opacity-50 ${
                        selected
                          ? "border-cyan-400/60 bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-200 ring-1 ring-cyan-400/35"
                          : darkMode
                            ? "border-white/10 bg-slate-950/60 text-slate-400 hover:border-white/25 hover:text-slate-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-300 hover:text-slate-900"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{ps.shortLabel}</span>
                        <span className="rounded px-1 text-[9px] font-bold uppercase opacity-75">
                          {ps.difficulty}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Pointer Brush Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[11px] font-semibold ${darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                >
                  Pin Workbench:
                </span>
                {(["low", "mid", "high"] as const).map((role) => {
                  const active = pointerBrush === role;
                  const roleColors =
                    role === "low"
                      ? active
                        ? "bg-cyan-500 text-slate-950"
                        : "text-cyan-300"
                      : role === "mid"
                        ? active
                          ? "bg-amber-400 text-slate-950"
                          : "text-amber-300"
                        : active
                          ? "bg-violet-500 text-white"
                          : "text-violet-300";

                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setPointerBrush(role)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase transition ${active
                          ? `${roleColors} shadow-xs`
                          : darkMode
                            ? `bg-white/5 hover:bg-white/10 ${roleColors}`
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>

              {(pinLow !== null || pinMid !== null || pinHigh !== null) && (
                <div className="flex items-center gap-2">
                  {workspaceMode === "tutor" && !isCompleted && (
                    <button
                      type="button"
                      onClick={appendPointersToDraft}
                      className={`text-[11px] font-semibold transition ${darkMode
                          ? "text-cyan-300 hover:text-cyan-200"
                          : "text-indigo-600 hover:text-indigo-800"
                        }`}
                    >
                      + Use in draft
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearPointers}
                    className={`text-[11px] font-semibold ${darkMode
                        ? "text-slate-400 hover:text-slate-200"
                        : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Scratchpad Array Strip with Scanning Beam */}
            <div className="relative mt-3 overflow-hidden rounded-2xl p-1">
              <div
                aria-hidden="true"
                className="animate-scan-sweep pointer-events-none absolute inset-y-0 left-0 z-10 w-1/4 bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent"
              />
              <div
                className={`relative grid grid-cols-5 gap-2 sm:gap-1.5 ${
                  activeProblem.array.length === 10
                    ? "sm:grid-cols-10"
                    : "sm:grid-cols-9"
                }`}
                role="group"
                aria-label="Sorted array with indices"
              >
                {activeProblem.array.map((value, idx) => {
                  const isL = pinLow === idx;
                  const isM = pinMid === idx;
                  const isH = pinHigh === idx;
                  const outsideUserRange =
                    hasRangePins && (idx < pinLow! || idx > pinHigh!);

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleArrayTileClick(idx)}
                      className={`group flex flex-col items-center rounded-xl border py-2.5 transition-all duration-200 hover:-translate-y-0.5 ${isM
                          ? darkMode
                            ? "border-amber-400 bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/50"
                            : "border-amber-500 bg-amber-50 text-amber-950 ring-1 ring-amber-400/50"
                          : isL || isH
                            ? darkMode
                              ? "border-cyan-400/70 bg-cyan-500/15 text-white ring-1 ring-cyan-400/35"
                              : "border-indigo-500 bg-indigo-50 text-indigo-950"
                            : outsideUserRange
                              ? darkMode
                                ? "border-white/5 bg-slate-950/30 text-slate-600 opacity-45"
                                : "border-slate-200 bg-slate-100 text-slate-400 opacity-50"
                              : darkMode
                                ? "border-white/10 bg-slate-950/60 text-slate-100 hover:border-cyan-400/50"
                                : "border-slate-200 bg-gradient-to-b from-white to-slate-50 text-slate-900 hover:border-indigo-300"
                        }`}
                    >
                      <span
                        className={`font-mono text-sm font-bold ${outsideUserRange ? "line-through" : ""
                          }`}
                      >
                        {value}
                      </span>
                      <span
                        className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${darkMode
                            ? "bg-white/5 text-slate-400"
                            : "bg-slate-100 text-slate-500"
                          }`}
                      >
                        idx {idx}
                      </span>
                      <div className="mt-1 flex min-h-[15px] flex-wrap justify-center gap-0.5">
                        {isL && (
                          <span className="animate-pop-in rounded bg-cyan-500 px-1 text-[9px] font-bold text-slate-950">
                            L
                          </span>
                        )}
                        {isM && (
                          <span className="animate-pop-in rounded bg-amber-400 px-1 text-[9px] font-bold text-slate-950">
                            M
                          </span>
                        )}
                        {isH && (
                          <span className="animate-pop-in rounded bg-violet-500 px-1 text-[9px] font-bold text-white">
                            H
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {hasRangePins ? (
              <div className="mt-2.5 space-y-1">
                <div
                  className={`relative h-1.5 w-full overflow-hidden rounded-full ${darkMode ? "bg-white/10" : "bg-slate-200"
                    }`}
                >
                  <div
                    className="animate-gradient-flow absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-violet-500 transition-all duration-300 ease-out"
                    style={{
                      left: `${(pinLow! / activeProblem.array.length) * 100}%`,
                      width: `${((pinHigh! - pinLow! + 1) / activeProblem.array.length) * 100}%`,
                    }}
                  />
                </div>
                <p
                  className={`text-[10px] font-mono ${darkMode ? "text-cyan-300/80" : "text-indigo-700"
                    }`}
                >
                  Marked search range: [{pinLow}..{pinHigh}] (
                  {pinHigh! - pinLow! + 1} elements)
                </p>
              </div>
            ) : (
              <div className="mt-2.5 space-y-1">
                <div
                  className={`relative h-1.5 w-full overflow-hidden rounded-full ${darkMode ? "bg-white/10" : "bg-slate-200"
                    }`}
                >
                  <div className="animate-halving-demo absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-violet-500" />
                </div>
                <p
                  className={`text-[10px] font-mono ${darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                >
                  Binary halving concept: each comparison eliminates half the
                  remaining range
                </p>
              </div>
            )}

            {/* Required Points */}
            <div
              className={`mt-4 rounded-xl border p-4 ${darkMode
                  ? "border-white/10 bg-slate-950/50"
                  : "border-slate-200/80 bg-slate-50/80"
                }`}
            >
              <p
                className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
              >
                Your explanation should include:
              </p>
              <ol className="mt-2.5 space-y-2 text-sm">
                {CONCEPT_CARD.practiceProblem.requirements.map((req, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${darkMode
                          ? "bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/30"
                          : "bg-indigo-100 text-indigo-700"
                        }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`leading-snug ${darkMode ? "text-slate-300" : "text-slate-700"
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
            className={`animate-fade-slide-up [animation-delay:80ms] rounded-2xl border p-5 transition-colors ${cardSurface}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${darkMode ? "text-violet-400" : "text-slate-400"
                    }`}
                >
                  Source of Truth
                </span>
                <h2 className="text-base font-bold">{CONCEPT_CARD.title}</h2>
              </div>

              <div
                className={`inline-flex rounded-xl p-1 ${darkMode
                    ? "bg-slate-950/80 ring-1 ring-white/10"
                    : "bg-slate-100"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setConceptTab("notes")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${conceptTab === "notes"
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
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${conceptTab === "checkpoints"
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
                key="notes"
                className={`animate-section-swap-left mt-4 space-y-4 text-sm ${darkMode ? "text-slate-300" : "text-slate-600"
                  }`}
              >
                <div
                  className={`rounded-xl p-3.5 ring-1 ring-inset ${darkMode
                      ? "bg-indigo-500/10 ring-indigo-400/20"
                      : "bg-indigo-50/60 ring-indigo-500/10"
                    }`}
                >
                  <h3
                    className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-indigo-300" : "text-indigo-800"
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
                      className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-slate-200" : "text-slate-700"
                        }`}
                    >
                      How Binary Search Works
                    </h3>
                    <div className="flex gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${darkMode
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-slate-100 text-slate-700"
                          }`}
                      >
                        O(log n)
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${darkMode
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
              <div
                key="checkpoints"
                className="animate-section-swap-right mt-4 space-y-3 text-sm"
              >
                <p
                  className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                >
                  A complete answer demonstrates understanding of these 5
                  checkpoints:
                </p>
                <ul className="space-y-2">
                  {CONCEPT_CARD.evaluationCheckpoints.map((cp, i) => {
                    const cpMeta = CHECKPOINT_LABELS[i];
                    const verified = Boolean(
                      cpMeta &&
                      runState.demonstratedCheckpoints?.includes(cpMeta.id)
                    );
                    return (
                      <li
                        key={i}
                        className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 transition-colors ${verified
                            ? darkMode
                              ? "border-emerald-500/35 bg-emerald-950/30 text-emerald-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : darkMode
                              ? "border-white/10 bg-slate-950/50 text-slate-200"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${verified
                                ? "bg-emerald-400"
                                : darkMode
                                  ? "bg-cyan-400/60"
                                  : "bg-indigo-400"
                              }`}
                          />
                          <span>{cp}</span>
                        </div>
                        {verified && (
                          <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                            Shown
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          <Compact3DGeometryStrip dark={darkMode} />
        </aside>

        {/* CENTER COLUMN: AI Tutor, Study Space, Activity Dashboard, OR Code Sandbox */}
        <div className="lg:col-span-7 xl:col-span-5">
          <div
            key={workspaceMode}
            className={
              swapDirection === "forward"
                ? "animate-section-swap-right"
                : "animate-section-swap-left"
            }
          >
          {workspaceMode === "study" ? (
            <StudySpace
              dark={darkMode}
              onStartPractice={() => switchWorkspaceMode("tutor")}
            />
          ) : workspaceMode === "activity" ? (
            <ActivityDashboard
              dark={darkMode}
              records={activityRecords}
              currentTurnCount={runState.turnCount}
              currentHintsUsed={runState.hintsUsed}
              currentStatus={runState.status}
              onClearHistory={handleClearActivityHistory}
              onStartNewRun={() => void handleStartNewRun()}
              onBackToTutor={() => switchWorkspaceMode("tutor")}
            />
          ) : workspaceMode === "sandbox" ? (
            <CodeSandboxStretch dark={darkMode} />
          ) : (
            <div className="animate-fade-slide-up [animation-delay:120ms] relative rounded-2xl p-[1.5px] overflow-hidden">
              {darkMode && (
                <div
                  aria-hidden="true"
                  className="animate-border-spin pointer-events-none absolute -inset-[100%] bg-[conic-gradient(from_90deg_at_50%_50%,#06b6d4_0%,#6366f1_25%,#0f172a_50%,#8b5cf6_75%,#06b6d4_100%)] opacity-60"
                />
              )}
              <section
                aria-label="Tutoring Session"
                className={`relative flex flex-col overflow-hidden rounded-2xl border transition-colors ${cardSurface}`}
              >
                {/* Live Rule Meter + Visual Turn Progress + Run Timer */}
                <div
                  className={`border-b px-5 py-3.5 ${darkMode
                      ? "border-white/10 bg-slate-950/60"
                      : "border-slate-200/80 bg-slate-50/70"
                    }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-slate-300" : "text-slate-600"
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
                              className={`h-2.5 w-8 rounded-full transition-all duration-300 ${done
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
                        className={`rounded-lg px-2.5 py-1 font-mono ${darkMode
                            ? "bg-white/5 text-slate-300 ring-1 ring-white/10"
                            : "bg-white text-slate-700 ring-1 ring-slate-200"
                          }`}
                      >
                        {formatElapsed(elapsedSeconds)}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 ${darkMode
                            ? "bg-white/5 text-slate-200 ring-1 ring-white/10"
                            : "bg-white text-slate-700 ring-1 ring-slate-200"
                          }`}
                      >
                        Hints: {runState.hintsUsed} / {maxAllowedHints}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 ${darkMode
                            ? "bg-white/5 text-slate-200 ring-1 ring-white/10"
                            : "bg-white text-slate-700 ring-1 ring-slate-200"
                          }`}
                      >
                        Clarification: {runState.clarificationUsed ? 1 : 0} / 1
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${isCompleted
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

                {showInspector && (
                  <div
                    aria-label="Live AI Inspector Telemetry"
                    className={`animate-fade-slide-up border-b px-5 py-3.5 text-xs space-y-2.5 ${darkMode
                        ? "border-cyan-500/25 bg-cyan-950/20 text-slate-200"
                        : "border-indigo-200 bg-indigo-50/70 text-slate-800"
                      }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`font-bold uppercase tracking-wider text-[11px] ${darkMode ? "text-cyan-300" : "text-indigo-700"
                          }`}
                      >
                        AI Inspector · State Machine &amp; Concept Grounding
                      </span>
                      <span className="font-mono text-[11px] opacity-80">
                        Classification:{" "}
                        <strong>
                          {runState.lastClassification || "AWAITING_TURN_1"}
                        </strong>
                      </span>
                    </div>

                    <p className="font-mono text-[11px] opacity-90">
                      Rule Engine:{" "}
                      {runState.lastRuleDecision ||
                        "Ready — Turn 1/3 active; clarification & hints available."}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {CHECKPOINT_LABELS.map((cp) => {
                        const ok = runState.demonstratedCheckpoints?.includes(
                          cp.id
                        );
                        return (
                          <span
                            key={cp.id}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${ok
                                ? darkMode
                                  ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                                  : "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                                : darkMode
                                  ? "bg-white/5 text-slate-400 ring-1 ring-white/10"
                                  : "bg-white text-slate-500 ring-1 ring-slate-200"
                              }`}
                          >
                            {ok ? "✓ " : "○ "}
                            {cp.short}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {fallbackActive && (
                  <div
                    role="status"
                    className={`border-b px-5 py-2.5 text-xs font-medium ${darkMode
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                        : "border-amber-200 bg-amber-50/90 text-amber-900"
                      }`}
                  >
                    Fallback Tutor Active: The primary AI provider was temporarily
                    unavailable or unconfigured, so a Concept-Card-grounded
                    fallback handled a response.
                  </div>
                )}

                {/* Conversation Feed */}
                <div
                  ref={feedContainerRef}
                  className={`flex-1 space-y-4 p-5 sm:p-6 min-h-[340px] ${
                    isCompleted
                      ? "overflow-visible"
                      : "max-h-[540px] overflow-y-auto"
                  }`}
                >
                  {/* Initial Tutor Greeting */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 text-xs font-bold text-white shadow-sm">
                      AI
                    </div>
                    <div
                      className={`max-w-[90%] rounded-2xl rounded-tl-sm border px-4 py-3.5 text-sm leading-relaxed ${darkMode
                          ? "border-white/10 bg-slate-950/60 text-slate-200"
                          : "border-slate-200/80 bg-slate-50/80 text-slate-700"
                        }`}
                    >
                      <p
                        className={`text-xs font-bold ${darkMode ? "text-cyan-300" : "text-slate-900"
                          }`}
                      >
                        AI Tutor
                      </p>
                      <p className="mt-1">
                        Walk me through how Binary Search checks for target{" "}
                        <strong>{activeProblem.target}</strong> in{" "}
                        {renderFormattedText(
                          `\`[${activeProblem.array.join(", ")}]\``,
                          darkMode
                        )}
                        . Include initial boundaries, each{" "}
                        {renderFormattedText("`mid`", darkMode)} index &amp;
                        element, boundary updates, final outcome, and number of
                        middle elements inspected.
                      </p>
                    </div>
                  </div>

                  {runState.history.map((entry, index) => {
                    const isLearner = entry.role === "learner";
                    const isWrongVerdict =
                      !isLearner && entry.classification === "INCORRECT";
                    const isPartialVerdict =
                      !isLearner && entry.classification === "PARTIAL";
                    const isCorrectVerdict =
                      !isLearner && entry.classification === "CORRECT";
                    return (
                      <div
                        key={index}
                        className={`animate-fade-slide-up flex items-start gap-3 ${isLearner ? "flex-row-reverse" : ""
                          }`}
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${isLearner
                              ? "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm"
                              : isWrongVerdict
                                ? "bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm"
                                : "bg-gradient-to-br from-cyan-400 to-indigo-600 text-white shadow-sm"
                            }`}
                        >
                          {isLearner ? "You" : "AI"}
                        </div>

                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${isLearner
                              ? "rounded-tr-sm bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-900/20"
                              : isWrongVerdict
                                ? darkMode
                                  ? "rounded-tl-sm border border-rose-500/40 bg-rose-950/25 text-slate-100"
                                  : "rounded-tl-sm border border-rose-300 bg-rose-50/70 text-slate-800 shadow-2xs"
                                : darkMode
                                  ? "rounded-tl-sm border border-white/10 bg-slate-950/70 text-slate-100"
                                  : "rounded-tl-sm border border-slate-200/80 bg-white text-slate-800 shadow-2xs"
                            }`}
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-bold ${isLearner
                                  ? "text-indigo-100"
                                  : isWrongVerdict
                                    ? darkMode
                                      ? "text-rose-300"
                                      : "text-rose-800"
                                    : darkMode
                                      ? "text-cyan-300"
                                      : "text-slate-900"
                                }`}
                            >
                              {isLearner ? "Your Attempt" : "AI Tutor"}
                            </span>
                            {isWrongVerdict && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${darkMode
                                    ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40"
                                    : "bg-rose-100 text-rose-800 ring-1 ring-rose-600/25"
                                  }`}
                              >
                                ✗ Wrong Answer
                              </span>
                            )}
                            {isPartialVerdict && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${darkMode
                                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/35"
                                    : "bg-amber-100 text-amber-900 ring-1 ring-amber-600/25"
                                  }`}
                              >
                                ◐ Incomplete / Needs Fix
                              </span>
                            )}
                            {isCorrectVerdict && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${darkMode
                                    ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/35"
                                    : "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-600/25"
                                  }`}
                              >
                                ✓ Correct
                              </span>
                            )}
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
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${darkMode
                                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30"
                                    : "bg-amber-100 text-amber-900 ring-1 ring-amber-600/20"
                                  }`}
                              >
                                Fallback Mode
                              </span>
                            )}
                          </div>
                          <p>
                            {isLearner
                              ? entry.text
                              : renderFormattedText(entry.text, darkMode)}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {isLoading && (
                    <div className="animate-fade-slide-up flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-indigo-600 text-xs font-bold text-white shadow-sm">
                        AI
                      </div>
                      <div
                        className={`inline-flex items-center gap-3 rounded-2xl rounded-tl-sm border px-4 py-3 text-sm ${darkMode
                            ? "border-cyan-500/25 bg-slate-950/70 text-cyan-200"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                          }`}
                      >
                        <span className="flex items-center gap-1" aria-hidden="true">
                          <span className="animate-typing-dot h-1.5 w-1.5 rounded-full bg-cyan-400" />
                          <span className="animate-typing-dot h-1.5 w-1.5 rounded-full bg-indigo-400 [animation-delay:180ms]" />
                          <span className="animate-typing-dot h-1.5 w-1.5 rounded-full bg-violet-400 [animation-delay:360ms]" />
                        </span>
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
                      className={`animate-fade-slide-up rounded-2xl border p-5 space-y-4 ${labelStyle(summary.label).banner
                        }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p
                            className={`text-[11px] font-bold uppercase tracking-wider ${darkMode ? "text-slate-400" : "text-slate-500"
                              }`}
                          >
                            Run Complete · {formatElapsed(elapsedSeconds)}
                          </p>
                          <h3 className="text-lg font-bold">
                            Understanding Summary
                          </h3>
                          <p
                            className={`text-xs ${darkMode ? "text-slate-300" : "text-slate-600"
                              }`}
                          >
                            {labelStyle(summary.label).subtitle}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${labelStyle(summary.label).badge
                              }`}
                          >
                            {summary.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopySummary()}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${darkMode
                                ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                          >
                            {copiedSummary ? "Copied!" : "Copy Summary"}
                          </button>
                        </div>
                      </div>

                      <p
                        className={`text-sm leading-relaxed ${darkMode ? "text-slate-200" : "text-slate-700"
                          }`}
                      >
                        {summary.explanation}
                      </p>

                      {summary.detectedGap && (
                        <div
                          className={`rounded-xl border px-3.5 py-2.5 text-xs ${darkMode
                              ? "border-amber-400/25 bg-amber-500/10 text-amber-200"
                              : "border-amber-200 bg-amber-50 text-amber-900"
                            }`}
                        >
                          <strong className="font-bold">Observed Gap: </strong>
                          {summary.detectedGap}
                        </div>
                      )}

                      {summary.revealWorkedSolution && (
                        <div
                          className={`overflow-x-auto rounded-xl border p-4 ${darkMode
                              ? "border-white/10 bg-slate-950/75"
                              : "border-slate-200 bg-white"
                            }`}
                        >
                          <p
                            className={`mb-2.5 text-xs font-bold uppercase tracking-wider ${darkMode ? "text-slate-400" : "text-slate-600"
                              }`}
                          >
                            Reference Trace Table
                          </p>
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr
                                className={`border-b ${darkMode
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
                              className={`divide-y ${darkMode ? "divide-white/5" : "divide-slate-100"
                                }`}
                            >
                              {activeProblem.referenceTrace.map((row) => (
                                <tr key={row.iteration}>
                                  <td className="py-2 pr-3 font-mono font-semibold">
                                    {row.iteration}
                                  </td>
                                  <td className="py-2 pr-3 font-mono">
                                    {row.low}
                                  </td>
                                  <td className="py-2 pr-3 font-mono">
                                    {row.high}
                                  </td>
                                  <td
                                    className={`py-2 pr-3 font-mono font-semibold ${darkMode
                                        ? "text-cyan-300"
                                        : "text-indigo-700"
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
                            className={`mt-3 flex flex-wrap gap-3 border-t pt-2.5 text-xs font-semibold ${darkMode
                                ? "border-white/10 text-slate-300"
                                : "border-slate-100 text-slate-700"
                              }`}
                          >
                            <span>Target: {activeProblem.target}</span>
                            <span>·</span>
                            <span>
                              {activeProblem.finalResult.searchSuccessful
                                ? `Found at index: ${activeProblem.finalResult.foundAtIndex}`
                                : "Outcome: Not found (low > high, index -1)"}
                            </span>
                            <span>·</span>
                            <span>
                              Middle elements inspected:{" "}
                              {activeProblem.finalResult.middleElementsInspected}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Post-Run Interactive Visual Playback */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-cyan-300" : "text-indigo-700"
                              }`}
                          >
                            Visual Step-by-Step Replay
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowVisualizer((v) => !v)}
                            className={`text-xs font-semibold ${darkMode
                                ? "text-slate-300 hover:text-white"
                                : "text-slate-600 hover:text-slate-900"
                              }`}
                          >
                            {showVisualizer
                              ? "Hide visualizer"
                              : "Show visualizer"}
                          </button>
                        </div>
                        {showVisualizer && (
                          <BinarySearchVisualizer
                            dark={darkMode}
                            problemSet={activeProblem}
                          />
                        )}
                      </div>

                      <div
                        className={`rounded-xl border p-4 ${darkMode
                            ? "border-indigo-400/25 bg-indigo-500/10"
                            : "border-indigo-200/80 bg-indigo-50/80"
                          }`}
                      >
                        <p
                          className={`text-xs font-bold uppercase tracking-wider ${darkMode ? "text-indigo-300" : "text-indigo-800"
                            }`}
                        >
                          Recommended Next Step
                        </p>
                        <p
                          className={`mt-1 text-sm leading-relaxed ${darkMode ? "text-slate-100" : "text-indigo-950"
                            }`}
                        >
                          {summary.nextStep}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleStartNewRun()}
                          disabled={isLoading}
                          className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:opacity-50"
                        >
                          Start New Run
                        </button>
                        <button
                          type="button"
                          onClick={() => switchWorkspaceMode("activity")}
                          className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${darkMode
                              ? "border-white/15 bg-white/5 text-cyan-300 hover:bg-white/10"
                              : "border-slate-200 bg-white text-indigo-700 hover:bg-slate-50"
                            }`}
                        >
                          View Activity
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Input Composer */}
                <div
                  className={`border-t p-4 sm:p-5 ${darkMode
                      ? "border-white/10 bg-slate-950/60"
                      : "border-slate-200/80 bg-slate-50/70"
                    }`}
                >
                  {errorMsg && (
                    <div
                      role="alert"
                      className={`mb-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${darkMode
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
                        className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"
                          }`}
                      >
                        Explain each step, or start with a blank outline:
                      </span>
                      <button
                        type="button"
                        onClick={() => setInput(TRACE_TEMPLATE)}
                        disabled={isLoading || isCompleted}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${darkMode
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
                    className={`w-full resize-none rounded-xl border px-4 py-3 text-sm transition focus:outline-none focus:ring-2 disabled:opacity-60 ${darkMode
                        ? "border-white/15 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:ring-cyan-400/20"
                        : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-indigo-500/20"
                      }`}
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => void submitAction("SHOW_SOLUTION")}
                      disabled={isLoading || isCompleted}
                      className={`rounded-xl border px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 disabled:opacity-50 ${darkMode
                          ? "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 focus:ring-cyan-400/20"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-indigo-600/20"
                        }`}
                    >
                      Show Solution
                    </button>

                    <div className="flex items-center gap-3">
                      <span
                        className={`hidden text-xs sm:inline ${darkMode ? "text-slate-500" : "text-slate-400"
                          }`}
                      >
                        ⌘ / Ctrl + Enter
                      </span>
                      <button
                        type="button"
                        onClick={() => void submitAction("SUBMIT")}
                        disabled={isLoading || isCompleted}
                        className="animate-gradient-flow relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-cyan-400/40 disabled:opacity-50"
                      >
                        <span
                          aria-hidden="true"
                          className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                        />
                        <span className="relative">
                          {isLoading ? "Evaluating..." : "Submit Attempt"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
          </div>

          <BottomLearningBento
            dark={darkMode}
            canInsertSnippet={workspaceMode === "tutor" && !isCompleted}
            onInsertSnippet={handleInsertSnippet}
          />
        </div>

        {/* RIGHT COMMAND RAIL: 3D Geometric Core, Telemetry Matrix & Moving HTML/CSS/JS Stack */}
        <aside
          className="lg:col-span-12 xl:col-span-3"
          aria-label="3D Kinetic and Session Telemetry Rail"
        >
          <RightCommandRail
            dark={darkMode}
            turnCount={runState.turnCount}
            hintsUsed={runState.hintsUsed}
            maxHints={maxAllowedHints}
            status={runState.status}
            demonstratedCheckpoints={runState.demonstratedCheckpoints ?? []}
            completedRunsCount={activityRecords.length}
            workspaceMode={workspaceMode}
            onChangeMode={switchWorkspaceMode}
          />
        </aside>
      </main>

      {/* Architecture & Rules Modal */}
      {showArchitectureModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tutor Architecture and Rules"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div
            className={`animate-pop-in w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4 ${darkMode
                ? "border-white/15 bg-slate-900 text-slate-100"
                : "border-slate-200 bg-white text-slate-900"
              }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                AI Evaluates, Code Governs
              </h2>
              <button
                type="button"
                onClick={() => setShowArchitectureModal(false)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold opacity-70 hover:opacity-100"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-sm leading-relaxed opacity-90">
              <p>
                <strong>1. Strict State Machine:</strong> Maximum 3 learner
                turns, 2 progressive hints, and 1 neutral Turn-1 clarifying
                question (which caps total hints to 1). All limits are enforced
                server-side using HMAC-SHA256 signed state tokens.
              </p>
              <p>
                <strong>2. Concept-Grounded Gemini AI:</strong> Evaluates
                reasoning via Zod-validated JSON Structured Outputs strictly
                against the Binary Search Concept Card, with anti-spoiler and
                prompt-injection defenses.
              </p>
              <p>
                <strong>3. Understanding Labels:</strong>{" "}
                <em>Demonstrated Understanding</em> (0 hints, clarifications do
                not penalize), <em>Developing</em> (solved with hints), or{" "}
                <em>Getting Started</em> (revealed worked solution).
              </p>
              <p>
                <strong>4. Stretch Aids:</strong> Post-run step-by-step visual
                replay and an isolated browser Web Worker Code Sandbox (500ms
                watchdog, zero server execution).
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowArchitectureModal(false)}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
