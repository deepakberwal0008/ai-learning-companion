"use client";

import { useState } from "react";

interface TestCaseResult {
  input: number[];
  target: number;
  expected: number;
  actual: unknown;
  passed: boolean;
  error?: string;
}

const PDF_TEST_CASES: Array<{
  input: number[];
  target: number;
  expected: number;
}> = [
  { input: [3, 8, 12, 17, 23, 31, 38, 42, 56], target: 31, expected: 5 },
  { input: [2, 5, 9, 14, 18, 21, 27], target: 2, expected: 0 },
  { input: [2, 5, 9, 14, 18, 21, 27], target: 27, expected: 6 },
  { input: [1, 4, 7, 10, 13], target: 6, expected: -1 },
  { input: [], target: 9, expected: -1 },
  { input: [8], target: 8, expected: 0 },
];

const STARTER_CODE = `function binarySearch(arr, target) {
  // Initialise low and high, then loop while low <= high
  // Return the 0-based index, or -1 if not found
  return -1;
}`;

function runInIsolatedWorker(code: string): Promise<TestCaseResult[]> {
  return new Promise((resolve, reject) => {
    const workerSource = `
      "use strict";
      const blocked = () => { throw new Error("Blocked in isolated sandbox"); };
      try {
        Object.defineProperty(self, "fetch", { value: blocked });
        Object.defineProperty(self, "XMLHttpRequest", { value: blocked });
        Object.defineProperty(self, "WebSocket", { value: blocked });
        Object.defineProperty(self, "importScripts", { value: blocked });
      } catch (_) {}

      self.onmessage = function(e) {
        const { userCode, cases } = e.data;
        try {
          const factory = new Function(
            "fetch",
            "XMLHttpRequest",
            "WebSocket",
            "importScripts",
            "navigator",
            '"use strict";\\n' + userCode + '\\n; return typeof binarySearch === "function" ? binarySearch : null;'
          );
          const fn = factory(undefined, undefined, undefined, undefined, undefined);
          if (typeof fn !== "function") {
            self.postMessage({ fatal: "Please define function binarySearch(arr, target)." });
            return;
          }
          const results = cases.map((tc) => {
            try {
              const actual = fn(tc.input.slice(), tc.target);
              return {
                input: tc.input,
                target: tc.target,
                expected: tc.expected,
                actual,
                passed: actual === tc.expected,
              };
            } catch (err) {
              return {
                input: tc.input,
                target: tc.target,
                expected: tc.expected,
                actual: null,
                passed: false,
                error: err && err.message ? err.message : "Runtime error",
              };
            }
          });
          self.postMessage({ results });
        } catch (err) {
          self.postMessage({
            fatal: err && err.message ? err.message : "Syntax error in code",
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);

    const timeout = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      reject(
        new Error(
          "Execution timed out after 500ms (check for an infinite loop)."
        )
      );
    }, 500);

    worker.onmessage = (e) => {
      clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      if (e.data?.fatal) {
        reject(new Error(e.data.fatal));
      } else {
        resolve(e.data?.results || []);
      }
    };

    worker.onerror = (err) => {
      clearTimeout(timeout);
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
      reject(new Error(err.message || "Sandbox execution failed."));
    };

    worker.postMessage({ userCode: code, cases: PDF_TEST_CASES });
  });
}

export default function CodeSandboxStretch({
  dark = true,
}: {
  dark?: boolean;
}) {
  const [code, setCode] = useState(STARTER_CODE);
  const [results, setResults] = useState<TestCaseResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function handleRun() {
    setRunning(true);
    setError(null);
    try {
      const out = await runInIsolatedWorker(code);
      setResults(out);
    } catch (err) {
      setResults(null);
      setError(err instanceof Error ? err.message : "Sandbox error");
    } finally {
      setRunning(false);
    }
  }

  const passedCount = results ? results.filter((r) => r.passed).length : 0;

  return (
    <div
      className={`rounded-2xl border p-5 space-y-4 ${
        dark
          ? "border-white/10 bg-slate-900/75 backdrop-blur-xl text-slate-100 shadow-xl shadow-black/30"
          : "border-slate-200 bg-white text-slate-900 shadow-sm"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span
            className={`text-[11px] font-bold uppercase tracking-wider ${
              dark ? "text-cyan-400" : "text-indigo-600"
            }`}
          >
            Optional Stretch · Isolated Web Worker
          </span>
          <h2 className="text-lg font-bold">
            Binary Search Implementation Sandbox
          </h2>
          <p
            className={`text-xs ${
              dark ? "text-slate-400" : "text-slate-500"
            }`}
          >
            Executes purely inside an isolated browser Web Worker (500ms timeout,
            no network/server access) against all 6 official test cases.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCode(STARTER_CODE);
            setResults(null);
            setError(null);
          }}
          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            dark
              ? "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          Reset Code
        </button>
      </div>

      <textarea
        value={code}
        onChange={(e) => setCode(e.target.value)}
        rows={9}
        spellCheck={false}
        aria-label="Binary Search JavaScript editor"
        className={`w-full rounded-xl border p-4 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 ${
          dark
            ? "border-white/15 bg-slate-950/90 text-cyan-100 focus:border-cyan-400 focus:ring-cyan-400/20"
            : "border-slate-200 bg-slate-950 text-cyan-100 focus:border-indigo-500 focus:ring-indigo-500/20"
        }`}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`text-xs ${
            dark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          Expected signature:{" "}
          <code className="font-mono">binarySearch(arr, target)</code>
        </span>
        <button
          type="button"
          onClick={() => void handleRun()}
          disabled={running}
          className="rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 disabled:opacity-50"
        >
          {running ? "Running in Sandbox..." : "Run 6 Test Cases"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            dark
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {error}
        </div>
      )}

      {results && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">
              Test Results: {passedCount} / {results.length} Passed
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                passedCount === results.length
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                  : "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40"
              }`}
            >
              {passedCount === results.length ? "All Passed" : "Needs Fixes"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {results.map((r, i) => (
              <div
                key={i}
                className={`rounded-xl border p-3 text-xs ${
                  r.passed
                    ? dark
                      ? "border-emerald-500/30 bg-emerald-950/30"
                      : "border-emerald-200 bg-emerald-50"
                    : dark
                      ? "border-rose-500/30 bg-rose-950/30"
                      : "border-rose-200 bg-rose-50"
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="font-mono">
                    [{r.input.join(", ")}] · target {r.target}
                  </span>
                  <span
                    className={
                      r.passed ? "text-emerald-400" : "text-rose-400"
                    }
                  >
                    {r.passed ? "PASS" : "FAIL"}
                  </span>
                </div>
                <p className="mt-1 font-mono opacity-80">
                  Expected: {r.expected} · Got:{" "}
                  {r.error ? `Error(${r.error})` : String(r.actual)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
