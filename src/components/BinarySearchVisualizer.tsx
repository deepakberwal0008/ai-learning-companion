"use client";

import { useEffect, useState } from "react";
import { PROBLEM_SETS, type ProblemSet } from "@/lib/conceptCard";

interface BinarySearchVisualizerProps {
  dark?: boolean;
  problemSet?: ProblemSet;
}

export default function BinarySearchVisualizer({
  dark = true,
  problemSet = PROBLEM_SETS[0],
}: BinarySearchVisualizerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const trace = problemSet.referenceTrace;
  const current = trace[Math.min(stepIdx, trace.length - 1)];
  const array = problemSet.array;
  const target = problemSet.target;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= trace.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [isPlaying, trace.length]);

  const isFound = current.arrayMid === target;
  const rangeLeftPct = (current.low / array.length) * 100;
  const rangeWidthPct =
    ((current.high - current.low + 1) / array.length) * 100;

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        dark
          ? "border-cyan-500/25 bg-slate-950/70 text-slate-100"
          : "border-indigo-200 bg-white text-slate-900"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p
            className={`text-[11px] font-bold uppercase tracking-wider ${
              dark ? "text-cyan-400" : "text-indigo-600"
            }`}
          >
            Interactive Visual Trace · Stretch Aid
          </p>
          <p className="text-sm font-bold">
            Iteration {current.iteration} of {trace.length}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (stepIdx === trace.length - 1 && !isPlaying) {
                setStepIdx(0);
              }
              setIsPlaying((p) => !p);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
              dark
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/30 hover:bg-cyan-500/30"
                : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
            }`}
          >
            {isPlaying
              ? "Pause"
              : stepIdx === trace.length - 1
                ? "Replay"
                : "Auto Play"}
          </button>

          {trace.map((step, idx) => (
            <button
              key={step.iteration}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(idx);
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                stepIdx === idx
                  ? dark
                    ? "bg-indigo-500 text-white shadow-sm"
                    : "bg-indigo-600 text-white"
                  : dark
                    ? "bg-slate-800/80 text-slate-400 hover:text-slate-200"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              #{step.iteration}
            </button>
          ))}
        </div>
      </div>

      {/* Animated Array Cells */}
      <div
        className={`mt-4 grid grid-cols-5 gap-2 sm:gap-1.5 ${
          array.length === 10 ? "sm:grid-cols-10" : "sm:grid-cols-9"
        }`}
      >
        {array.map((val, idx) => {
          const inRange = idx >= current.low && idx <= current.high;
          const isMid = idx === current.mid;
          const isLow = idx === current.low;
          const isHigh = idx === current.high;

          let cellClass = "";
          if (isMid && isFound) {
            cellClass = dark
              ? "border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/50 scale-[1.05] shadow-lg shadow-emerald-500/20"
              : "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/40 scale-[1.05]";
          } else if (isMid) {
            cellClass = dark
              ? "border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/40 scale-[1.04] shadow-md shadow-amber-500/15"
              : "border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-400/40 scale-[1.04]";
          } else if (inRange) {
            cellClass = dark
              ? "border-cyan-500/40 bg-slate-900 text-slate-100"
              : "border-indigo-300 bg-indigo-50/40 text-slate-900";
          } else {
            cellClass = dark
              ? "border-slate-800 bg-slate-950/40 text-slate-600 opacity-40 scale-[0.96]"
              : "border-slate-200 bg-slate-100/70 text-slate-400 opacity-45 scale-[0.96]";
          }

          return (
            <div
              key={idx}
              className={`flex flex-col items-center rounded-xl border py-2 transition-all duration-500 ${cellClass}`}
            >
              <span
                className={`font-mono text-sm font-bold ${
                  !inRange ? "line-through" : ""
                }`}
              >
                {val}
              </span>
              <span className="mt-0.5 font-mono text-[10px] opacity-75">
                idx {idx}
              </span>

              <div className="mt-1 flex min-h-[16px] flex-wrap justify-center gap-0.5">
                {isLow && (
                  <span
                    className={`animate-pop-in rounded px-1 text-[9px] font-bold uppercase ${
                      dark
                        ? "bg-cyan-500/30 text-cyan-200"
                        : "bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    L
                  </span>
                )}
                {isMid && (
                  <span
                    className={`animate-pop-in rounded px-1 text-[9px] font-bold uppercase ${
                      isFound
                        ? "bg-emerald-500 text-white"
                        : "bg-amber-400 text-slate-950"
                    }`}
                  >
                    M
                  </span>
                )}
                {isHigh && (
                  <span
                    className={`animate-pop-in rounded px-1 text-[9px] font-bold uppercase ${
                      dark
                        ? "bg-violet-500/30 text-violet-200"
                        : "bg-violet-100 text-violet-700"
                    }`}
                  >
                    H
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Sliding Active Range Window Bar */}
      <div className="mt-3 space-y-1">
        <div
          className={`relative h-2 w-full overflow-hidden rounded-full ${
            dark ? "bg-slate-800/80" : "bg-slate-200"
          }`}
        >
          <div
            className="animate-gradient-flow absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-emerald-400 transition-all duration-500 ease-out"
            style={{
              left: `${rangeLeftPct}%`,
              width: `${rangeWidthPct}%`,
            }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono opacity-65">
          <span>
            Active window: [{current.low}..{current.high}] (
            {current.high - current.low + 1} of {array.length} elements)
          </span>
          <span>{Math.round(rangeWidthPct)}% remaining</span>
        </div>
      </div>

      {/* Formula & Decision Callout */}
      <div
        className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs ${
          dark
            ? "bg-slate-900/90 text-slate-300 ring-1 ring-white/10"
            : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"
        }`}
      >
        <span className="font-mono">
          mid = floor(({current.low} + {current.high}) / 2) ={" "}
          <strong className={dark ? "text-amber-300" : "text-indigo-700"}>
            {current.mid}
          </strong>{" "}
          → array[{current.mid}] ={" "}
          <strong className={dark ? "text-white" : "text-slate-900"}>
            {current.arrayMid}
          </strong>
        </span>
        <span
          className={`font-semibold ${
            isFound
              ? dark
                ? "text-emerald-300"
                : "text-emerald-700"
              : dark
                ? "text-cyan-300"
                : "text-indigo-700"
          }`}
        >
          {current.decision}
        </span>
      </div>

      {/* Synced Halving Decision Path (O(log n) collapse: 9 -> 4 -> 1) */}
      <div
        className={`mt-3 rounded-lg border p-3 ${
          dark
            ? "border-white/10 bg-slate-900/60"
            : "border-slate-200 bg-slate-50/70"
        }`}
      >
        <p
          className={`mb-2 text-[10px] font-bold uppercase tracking-wider ${
            dark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          O(log n) Search-Space Collapse
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {trace.map((node, i) => {
            const active = i === stepIdx;
            const visited = i <= stepIdx;
            const foundNode = node.arrayMid === target;
            const count = node.high - node.low + 1;
            return (
              <div key={node.iteration} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIdx(i);
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-left transition-all duration-300 ${
                    active
                      ? foundNode
                        ? dark
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 scale-[1.04]"
                          : "border-emerald-500 bg-emerald-50 text-emerald-900 scale-[1.04]"
                        : dark
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-100 scale-[1.04]"
                          : "border-indigo-500 bg-indigo-50 text-indigo-900 scale-[1.04]"
                      : visited
                        ? dark
                          ? "border-white/15 bg-white/5 text-slate-300"
                          : "border-slate-300 bg-white text-slate-700"
                        : dark
                          ? "border-white/5 bg-slate-950/40 text-slate-500 opacity-50"
                          : "border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                  }`}
                >
                  <div className="font-mono text-[10px] font-bold">
                    [{node.low}..{node.high}] ({count} elem)
                  </div>
                  <div className="font-mono text-[11px]">
                    mid={node.mid} → {node.arrayMid}
                  </div>
                </button>
                {i < trace.length - 1 && (
                  <span
                    className={`font-mono text-xs font-bold ${
                      i < stepIdx
                        ? dark
                          ? "text-cyan-400"
                          : "text-indigo-600"
                        : "opacity-30"
                    }`}
                  >
                    {node.arrayMid < target ? "go right →" : "← go left"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
