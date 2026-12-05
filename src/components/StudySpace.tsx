"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface StudySpaceProps {
  dark?: boolean;
  onStartPractice: () => void;
}

const FLASHCARDS = [
  {
    prompt: "Why does Binary Search require a sorted array?",
    answer:
      "Because comparing array[mid] with the target only lets us safely discard an entire half when elements are ordered in ascending sequence.",
  },
  {
    prompt: "How is the middle index calculated on each iteration?",
    answer:
      "mid = floor((low + high) / 2), using zero-based indexing where low starts at 0 and high starts at n - 1.",
  },
  {
    prompt: "How do boundaries update when array[mid] is smaller than target?",
    answer:
      "The target must lie in the right half, so discard the left half including mid by updating low = mid + 1.",
  },
  {
    prompt: "How do boundaries update when array[mid] is greater than target?",
    answer:
      "The target must lie in the left half, so discard the right half including mid by updating high = mid - 1.",
  },
  {
    prompt: "When does Binary Search terminate, and what is its complexity?",
    answer:
      "It terminates when array[mid] == target (found) or when low > high (not present). Iterative time is O(log n) and auxiliary space is O(1).",
  },
];

const NOTES_KEY = "ai_tutor_study_notes_v1";
const notesListeners = new Set<() => void>();

function subscribeNotes(cb: () => void) {
  notesListeners.add(cb);
  return () => {
    notesListeners.delete(cb);
  };
}

function getNotesSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(NOTES_KEY) ?? "";
  } catch {
    return "";
  }
}

function getNotesServerSnapshot(): string {
  return "";
}

function writeStudyNotes(val: string) {
  try {
    window.localStorage.setItem(NOTES_KEY, val);
  } catch {
    // Ignore storage quota errors
  }
  notesListeners.forEach((cb) => cb());
}

export default function StudySpace({
  dark = true,
  onStartPractice,
}: StudySpaceProps) {
  // Study Focus Timer (default 15-min or 5-min sprint)
  const [presetMinutes, setPresetMinutes] = useState<5 | 15 | 25>(15);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Concept Flashcards
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCards, setReviewedCards] = useState<number[]>([]);

  // Local Scratchpad Notes
  const notes = useSyncExternalStore(
    subscribeNotes,
    getNotesSnapshot,
    getNotesServerSnapshot
  );

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  function selectPreset(mins: 5 | 15 | 25) {
    setTimerRunning(false);
    setPresetMinutes(mins);
    setSecondsLeft(mins * 60);
  }

  function handleFlip() {
    setFlipped((f) => !f);
    setReviewedCards((prev) =>
      prev.includes(cardIdx) ? prev : [...prev, cardIdx]
    );
  }

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secsDisplay = String(secondsLeft % 60).padStart(2, "0");
  const progressPct = Math.round(
    ((presetMinutes * 60 - secondsLeft) / (presetMinutes * 60)) * 100
  );

  const surface = dark
    ? "border-white/10 bg-slate-900/75 backdrop-blur-xl text-slate-100 shadow-2xl shadow-black/40"
    : "border-slate-200/90 bg-white text-slate-900 shadow-sm";

  const subCard = dark
    ? "border-white/10 bg-slate-950/60"
    : "border-slate-200 bg-slate-50/80";

  return (
    <div className="animate-fade-slide-up space-y-5">
      {/* Study Space Header + Focus Timer */}
      <div className={`rounded-2xl border p-5 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                dark ? "text-cyan-400" : "text-indigo-600"
              }`}
            >
              Concept-Card Grounded · Focus Suite
            </span>
            <h2 className="text-xl font-bold tracking-tight">Study Space</h2>
            <p
              className={`mt-0.5 text-xs ${
                dark ? "text-slate-400" : "text-slate-500"
              }`}
            >
              Review core Binary Search mechanics with flashcards, a focus
              timer, and your personal scratchpad before testing yourself.
            </p>
          </div>

          <button
            type="button"
            onClick={onStartPractice}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110"
          >
            Go to AI Tutor →
          </button>
        </div>

        {/* Focus Timer Strip */}
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${subCard}`}
        >
          <div className="flex items-center gap-4">
            <div className="font-mono text-3xl font-bold tracking-tight text-cyan-300">
              {minsDisplay}:{secsDisplay}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-75">
                Study Focus Timer
              </p>
              <div className="mt-1 flex gap-1.5">
                {([5, 15, 25] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => selectPreset(m)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                      presetMinutes === m
                        ? "bg-indigo-600 text-white"
                        : dark
                          ? "bg-white/5 text-slate-400 hover:text-slate-200"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                timerRunning
                  ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/35"
                  : "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/35 hover:bg-cyan-500/30"
              }`}
            >
              {timerRunning ? "Pause" : secondsLeft === 0 ? "Done" : "Start Focus"}
            </button>
            <button
              type="button"
              onClick={() => selectPreset(presetMinutes)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                dark
                  ? "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Reset
            </button>
          </div>
        </div>

        <div
          className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
            dark ? "bg-white/10" : "bg-slate-200"
          }`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Interactive Concept Flashcards */}
      <div className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
              Concept Flashcards ({cardIdx + 1} / {FLASHCARDS.length})
            </h3>
            <p className="text-xs opacity-60">
              Reviewed in session: {reviewedCards.length} / {FLASHCARDS.length}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIdx(
                  (i) => (i - 1 + FLASHCARDS.length) % FLASHCARDS.length
                );
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                dark
                  ? "border-white/15 bg-white/5 hover:bg-white/10"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i + 1) % FLASHCARDS.length);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                dark
                  ? "border-white/15 bg-white/5 hover:bg-white/10"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              Next
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleFlip}
          className={`w-full rounded-2xl border p-6 text-left transition-all duration-300 hover:scale-[1.005] ${
            flipped
              ? dark
                ? "border-emerald-400/35 bg-gradient-to-br from-emerald-950/40 to-slate-950/80"
                : "border-emerald-300 bg-emerald-50/70"
              : dark
                ? "border-cyan-400/25 bg-gradient-to-br from-indigo-950/40 to-slate-950/80"
                : "border-indigo-200 bg-indigo-50/50"
          }`}
        >
          <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              flipped
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-cyan-500/20 text-cyan-300"
            }`}
          >
            {flipped ? "Concept Answer · Click to flip" : "Question · Click to reveal"}
          </span>
          <p className="mt-3 text-base font-semibold leading-relaxed">
            {flipped
              ? FLASHCARDS[cardIdx].answer
              : FLASHCARDS[cardIdx].prompt}
          </p>
        </button>
      </div>

      {/* Personal Study Scratchpad */}
      <div className={`rounded-2xl border p-5 space-y-3 ${surface}`}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
              Study Scratchpad Notes
            </h3>
            <p className="text-xs opacity-60">
              Saved locally in your browser (never sent to the server)
            </p>
          </div>
          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => writeStudyNotes("")}
              className="text-xs font-semibold text-rose-400 hover:underline"
            >
              Clear notes
            </button>
          )}
        </div>

        <textarea
          rows={4}
          value={notes}
          onChange={(e) => writeStudyNotes(e.target.value)}
          placeholder="Jot down mid = floor((low + high) / 2), boundary conditions, or key ideas while studying..."
          className={`w-full resize-none rounded-xl border p-3.5 text-sm transition focus:outline-none focus:ring-2 ${
            dark
              ? "border-white/15 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:ring-cyan-400/20"
              : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-indigo-500/20"
          }`}
        />
      </div>
    </div>
  );
}
