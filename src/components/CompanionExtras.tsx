"use client";

import { useState } from "react";
import {
  CodeHoloCard3D,
  Crystal3D,
  Cube3D,
  Helix3D,
  HexPrism3D,
  HOLO_CSS_LINES,
  HOLO_HTML_LINES,
  HOLO_JS_LINES,
} from "@/components/Floating3DShapes";
import type { CheckpointId } from "@/lib/sessionToken";

interface BottomLearningBentoProps {
  dark?: boolean;
  canInsertSnippet: boolean;
  onInsertSnippet: (snippet: string) => void;
}

interface RightCommandRailProps {
  dark?: boolean;
  turnCount: number;
  hintsUsed: number;
  maxHints: number;
  status: "ACTIVE" | "COMPLETED";
  demonstratedCheckpoints: CheckpointId[];
  completedRunsCount: number;
  workspaceMode: "tutor" | "study" | "activity" | "sandbox";
  onChangeMode: (mode: "tutor" | "study" | "activity" | "sandbox") => void;
}

const SCALE_PRESETS = [
  { label: "16 items", n: 16, binarySteps: 4, linearAvg: 8 },
  { label: "1,024 items", n: 1024, binarySteps: 10, linearAvg: 512 },
  { label: "1M items", n: 1000000, binarySteps: 20, linearAvg: 500000 },
] as const;

const FORMULA_CHIPS = [
  {
    label: "Init bounds",
    snippet: "low = 0, high = array.length - 1",
  },
  {
    label: "Mid formula",
    snippet: "mid = floor((low + high) / 2)",
  },
  {
    label: "Search right",
    snippet: "array[mid] < target -> low = mid + 1",
  },
  {
    label: "Search left",
    snippet: "array[mid] > target -> high = mid - 1",
  },
];

export function BottomLearningBento({
  dark = true,
  canInsertSnippet,
  onInsertSnippet,
}: BottomLearningBentoProps) {
  const [scaleIdx, setScaleIdx] = useState(1);
  const preset = SCALE_PRESETS[scaleIdx];
  const speedup = Math.round(preset.linearAvg / preset.binarySteps);

  const cardSurface = dark
    ? "border-white/10 bg-slate-900/70 backdrop-blur-xl text-slate-100 shadow-xl shadow-black/30"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";

  const subSurface = dark
    ? "border-white/10 bg-slate-950/60"
    : "border-slate-200 bg-slate-50/80";

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      {/* O(log n) vs O(n) Scale Comparator */}
      <section
        aria-label="Complexity Comparison Simulator"
        className={`animate-fade-slide-up rounded-2xl border p-4 ${cardSurface}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                dark ? "text-cyan-400" : "text-indigo-600"
              }`}
            >
              Why Halving Matters
            </span>
            <h3 className="text-sm font-bold">
              O(log n) vs O(n) Search Cost
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
              dark
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
            }`}
          >
            ~{speedup}x fewer checks
          </span>
        </div>

        <div className="mt-3 flex gap-1.5">
          {SCALE_PRESETS.map((item, idx) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setScaleIdx(idx)}
              className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                scaleIdx === idx
                  ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-xs"
                  : dark
                    ? "bg-white/5 text-slate-400 hover:text-slate-200"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={`mt-3 space-y-2.5 rounded-xl border p-3 ${subSurface}`}>
          <div>
            <div className="flex justify-between text-[11px] font-semibold">
              <span className={dark ? "text-cyan-300" : "text-indigo-700"}>
                Binary Search O(log n)
              </span>
              <span className="font-mono">{preset.binarySteps} max steps</span>
            </div>
            <div
              className={`mt-1 h-2 w-full overflow-hidden rounded-full ${
                dark ? "bg-white/10" : "bg-slate-200"
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 transition-all duration-500"
                style={{
                  width: `${Math.max(4, Math.min(28, preset.binarySteps))}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-semibold opacity-80">
              <span>Linear Scan O(n)</span>
              <span className="font-mono">
                {preset.linearAvg.toLocaleString()} avg steps
              </span>
            </div>
            <div
              className={`mt-1 h-2 w-full overflow-hidden rounded-full ${
                dark ? "bg-white/10" : "bg-slate-200"
              }`}
            >
              <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-400/75 to-amber-500/75" />
            </div>
          </div>
        </div>
      </section>

      {/* Click-to-Insert Notation Scaffold */}
      <section
        aria-label="Notation Formula Helpers"
        className={`animate-fade-slide-up rounded-2xl border p-4 ${cardSurface}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                dark ? "text-violet-400" : "text-indigo-600"
              }`}
            >
              Formula Builder
            </span>
            <h3 className="text-sm font-bold">Core Invariants &amp; Syntax</h3>
          </div>
          <span className="text-[11px] opacity-60">
            {canInsertSnippet ? "Click to insert" : "Open Tutor to insert"}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {FORMULA_CHIPS.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={!canInsertSnippet}
              onClick={() => onInsertSnippet(item.snippet)}
              className={`group rounded-xl border p-2.5 text-left transition hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-65 disabled:hover:translate-y-0 ${
                dark
                  ? "border-white/10 bg-slate-950/60 hover:border-cyan-400/45"
                  : "border-slate-200 bg-slate-50/80 hover:border-indigo-300"
              }`}
            >
              <p
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  dark ? "text-cyan-300" : "text-indigo-700"
                }`}
              >
                {item.label}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] opacity-85">
                {item.snippet}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

const SHAPE_INFO = [
  {
    id: "crystal",
    name: "Octahedron",
    spec: "8-face SVG 3D crystal · rotateX/Y",
  },
  {
    id: "helix",
    name: "Double Helix",
    spec: "6-rung phase-shifted Z rotation",
  },
  {
    id: "prism",
    name: "Hex Prism",
    spec: "6-sided 60deg radial Z-extrusion",
  },
  {
    id: "cube",
    name: "Hypercube",
    spec: "Nested counter-spinning 3D cubes",
  },
] as const;

export function RightCommandRail({
  dark = true,
  turnCount,
  hintsUsed,
  maxHints,
  status,
  demonstratedCheckpoints,
  completedRunsCount,
  workspaceMode,
  onChangeMode,
}: RightCommandRailProps) {
  const [activeShape, setActiveShape] = useState<
    "crystal" | "helix" | "prism" | "cube"
  >("crystal");

  const cardSurface = dark
    ? "border-white/10 bg-slate-900/75 backdrop-blur-xl text-slate-100 shadow-2xl shadow-black/40"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";

  const subSurface = dark
    ? "border-white/10 bg-slate-950/60"
    : "border-slate-200 bg-slate-50/80";

  const activeMeta =
    SHAPE_INFO.find((s) => s.id === activeShape) ?? SHAPE_INFO[0];

  return (
    <div className="space-y-5">
      {/* 1. 3D Kinetic Sculpture Engine */}
      <section
        aria-label="3D Kinetic Animation Showcase"
        className={`animate-fade-slide-up rounded-2xl border p-4 ${cardSurface}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                dark ? "text-cyan-400" : "text-indigo-600"
              }`}
            >
              CSS 3D Engine
            </span>
            <h2 className="text-sm font-bold">3D Geometric Core</h2>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              dark
                ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/30"
                : "bg-indigo-50 text-indigo-700"
            }`}
          >
            preserve-3d
          </span>
        </div>

        <div
          className={`mt-3 flex flex-col items-center justify-center rounded-xl border py-4 ${subSurface}`}
        >
          <div className="flex h-24 items-center justify-center gap-4">
            {activeShape === "crystal" && <Crystal3D dark={dark} />}
            {activeShape === "helix" && <Helix3D dark={dark} />}
            {activeShape === "prism" && <HexPrism3D dark={dark} />}
            {activeShape === "cube" && (
              <Cube3D size={56} half={28} dark={dark} accent="cyan" />
            )}
          </div>
          <p className="mt-1 font-mono text-[10px] opacity-65">
            {activeMeta.spec}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {SHAPE_INFO.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveShape(s.id)}
              className={`rounded-lg px-1.5 py-1.5 text-[10px] font-bold transition ${
                activeShape === s.id
                  ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-xs"
                  : dark
                    ? "bg-white/5 text-slate-400 hover:text-slate-200"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Live Checkpoint & Quick Tools Hub */}
      <section
        aria-label="Session Telemetry and Quick Tools"
        className={`animate-fade-slide-up rounded-2xl border p-4 space-y-3 ${cardSurface}`}
      >
        <div className="flex items-center justify-between">
          <div>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                dark ? "text-emerald-400" : "text-emerald-700"
              }`}
            >
              Live Telemetry
            </span>
            <h2 className="text-sm font-bold">Session Matrix</h2>
          </div>
          <span className="font-mono text-xs font-bold text-cyan-300">
            {demonstratedCheckpoints.length} / 5 shown
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className={`rounded-xl border p-2 ${subSurface}`}>
            <p className="text-[10px] opacity-60">Turn</p>
            <p className="font-mono text-sm font-bold">{turnCount}/3</p>
          </div>
          <div className={`rounded-xl border p-2 ${subSurface}`}>
            <p className="text-[10px] opacity-60">Hints</p>
            <p className="font-mono text-sm font-bold">
              {hintsUsed}/{maxHints}
            </p>
          </div>
          <div className={`rounded-xl border p-2 ${subSurface}`}>
            <p className="text-[10px] opacity-60">History</p>
            <p className="font-mono text-sm font-bold">{completedRunsCount}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onChangeMode("study")}
            className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
              workspaceMode === "study"
                ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                : subSurface
            }`}
          >
            Study Flashcards
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("activity")}
            className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
              workspaceMode === "activity"
                ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                : subSurface
            }`}
          >
            Activity Log
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("sandbox")}
            className={`col-span-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
              workspaceMode === "sandbox"
                ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-200"
                : subSurface
            }`}
          >
            Open Code Sandbox (Web Worker)
          </button>
        </div>

        <p className="text-[11px] opacity-65">
          Run status:{" "}
          <strong className={status === "ACTIVE" ? "text-emerald-400" : ""}>
            {status === "ACTIVE" ? "Active Reasoning" : "Summary Ready"}
          </strong>
        </p>
      </section>

      {/* 3. Moving 3D HTML / CSS / JS Matrix Stack */}
      <section
        aria-label="3D Animated Code Stack"
        className={`animate-fade-slide-up rounded-2xl border p-4 space-y-3 ${cardSurface}`}
      >
        <div>
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              dark ? "text-amber-300" : "text-amber-700"
            }`}
          >
            3D Code Cards
          </span>
          <h2 className="text-sm font-bold">HTML · CSS · JS Motion</h2>
        </div>

        <div className="space-y-3">
          <div className="flex justify-center">
            <CodeHoloCard3D
              lang="HTML"
              badge="<HTML/>"
              lines={HOLO_HTML_LINES}
              dark={dark}
              variant="a"
            />
          </div>
          <div className="flex justify-center">
            <CodeHoloCard3D
              lang="CSS"
              badge="{CSS3}"
              lines={HOLO_CSS_LINES}
              dark={dark}
              variant="b"
            />
          </div>
          <div className="flex justify-center">
            <CodeHoloCard3D
              lang="JS"
              badge="JS()"
              lines={HOLO_JS_LINES}
              dark={dark}
              variant="a"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
