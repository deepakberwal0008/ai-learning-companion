"use client";

import { useEffect, useState } from "react";
import { CONCEPT_CARD } from "@/lib/conceptCard";

interface BinarySearchVisualizerProps {
  dark?: boolean;
}

export default function BinarySearchVisualizer({
  dark = true,
}: BinarySearchVisualizerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const trace = CONCEPT_CARD.referenceTrace;
  const current = trace[stepIdx];
  const array = CONCEPT_CARD.practiceProblem.array;
  const target = CONCEPT_CARD.practiceProblem.target;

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
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              dark
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/30 hover:bg-cyan-500/30"
                : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
            }`}
          >
            {isPlaying ? "Pause" : stepIdx === trace.length - 1 ? "Replay" : "Auto Play"}
          </button>

          {trace.map((step, idx) => (
            <button
              key={step.iteration}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(idx);
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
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
      <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-9 sm:gap-1.5">
        {array.map((val, idx) => {
          const inRange = idx >= current.low && idx <= current.high;
          const isMid = idx === current.mid;
          const isLow = idx === current.low;
          const isHigh = idx === current.high;

          let cellClass = "";
          if (isMid && isFound) {
            cellClass = dark
              ? "border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-2 ring-emerald-400/40 scale-[1.03]"
              : "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-400/40 scale-[1.03]";
          } else if (isMid) {
            cellClass = dark
              ? "border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/35 scale-[1.03]"
              : "border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-400/40 scale-[1.03]";
          } else if (inRange) {
            cellClass = dark
              ? "border-cyan-500/40 bg-slate-900 text-slate-100"
              : "border-indigo-300 bg-indigo-50/40 text-slate-900";
          } else {
            cellClass = dark
              ? "border-slate-800 bg-slate-950/40 text-slate-600 opacity-45"
              : "border-slate-200 bg-slate-100/70 text-slate-400 opacity-50";
          }

          return (
            <div
              key={idx}
              className={`flex flex-col items-center rounded-xl border py-2 transition-all duration-300 ${cellClass}`}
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

              <div className="mt-1 flex flex-wrap justify-center gap-0.5 min-h-[16px]">
                {isLow && (
                  <span
                    className={`rounded px-1 text-[9px] font-bold uppercase ${
                      dark
                        ? "bg-cyan-500/25 text-cyan-300"
                        : "bg-indigo-100 text-indigo-700"
                    }`}
                  >
                    L
                  </span>
                )}
                {isMid && (
                  <span
                    className={`rounded px-1 text-[9px] font-bold uppercase ${
                      isFound
                        ? "bg-emerald-500 text-white"
                        : "bg-amber-500 text-slate-950"
                    }`}
                  >
                    M
                  </span>
                )}
                {isHigh && (
                  <span
                    className={`rounded px-1 text-[9px] font-bold uppercase ${
                      dark
                        ? "bg-violet-500/25 text-violet-300"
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

      {/* Formula & Decision Callout */}
      <div
        className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs ${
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
    </div>
  );
}
