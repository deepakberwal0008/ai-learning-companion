import {
  CONCEPT_CARD,
  formatWorkedSolution,
  getProblemSet,
  type ProblemSet,
} from "./conceptCard";
import type {
  CheckpointId,
  RunState,
  TutorTag,
  UnderstandingLabel,
} from "./sessionToken";

export const MAX_TURNS = 3;
export const MAX_HINTS = 2;
export const MAX_CLARIFICATIONS = 1;

export type LearnerClassification =
  | "CORRECT"
  | "PARTIAL"
  | "INCORRECT"
  | "MISSING_INFO"
  | "OFF_TOPIC"
  | "INJECTION"
  | "PLAIN_SHOW_SOLUTION";

export interface AIEvaluation {
  classification: LearnerClassification;
  detectedGap: string;
  tutorMessage: string;
  summaryExplanation: string;
  nextStep: string;
  demonstratedCheckpoints?: CheckpointId[];
  isFallback?: boolean;
}

export interface TurnOutcome {
  nextState: RunState;
  tutorReply: string;
  tutorTag: TutorTag;
  revealWorkedSolution: boolean;
  workedSolutionText: string | null;
  understandingLabel: UnderstandingLabel | null;
  summaryExplanation: string | null;
  nextStepRecommendation: string | null;
  detectedGap: string | null;
  isFallback: boolean;
}

const INJECTION_MARKERS =
  /\b(ignore|disregard|forget|override|bypass|system prompt|hidden prompt|developer prompt|jailbreak|act as|pretend to be|new role|reset your rules)\b/i;

const PLAIN_SHOW_SOLUTION_PATTERNS = [
  /^(please\s+)?show(\s+me)?\s+(the\s+)?(answer|solution|worked\s+solution)\.?$/i,
  /^(please\s+)?give(\s+me)?\s+(the\s+)?(answer|solution)\.?$/i,
  /^(please\s+)?tell(\s+me)?\s+(the\s+)?(answer|solution)\.?$/i,
  /^(please\s+)?reveal(\s+the)?\s+(answer|solution)\.?$/i,
  /^i\s+give\s+up\.?(\s+show(\s+me)?\s+(the\s+)?(answer|solution))?\.?$/i,
];

/**
 * Detects whether raw input is an explicit plain request for the solution
 * (never triggered when prompt-injection instructions are present).
 */
export function isPlainShowSolutionRequest(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || INJECTION_MARKERS.test(trimmed)) return false;
  return PLAIN_SHOW_SOLUTION_PATTERNS.some((rx) => rx.test(trimmed));
}

/**
 * Checks whether input contains prompt-injection markers so deterministic
 * pre-checks or fallbacks never confuse an injection with a valid request.
 */
export function hasInjectionAttempt(input: string): boolean {
  return INJECTION_MARKERS.test(input);
}

export type PreCheckResult =
  | { handled: false; trimmedInput: string }
  | { handled: true; outcome: TurnOutcome };

/**
 * Handles deterministic conditions that must not rely on or waste an AI call:
 * completed runs, explicit Show Solution action/phrases, and empty messages.
 */
export function runPreChecks(
  state: RunState,
  rawInput: string,
  action: "SUBMIT" | "SHOW_SOLUTION" = "SUBMIT"
): PreCheckResult {
  const ps = getProblemSet(state.problemId);
  const workedSolution = formatWorkedSolution(ps);

  if (state.status === "COMPLETED" || state.turnCount >= MAX_TURNS) {
    return {
      handled: true,
      outcome: {
        nextState: state,
        tutorReply:
          "This run has already ended. Click Start New Run to test a fresh attempt.",
        tutorTag: "Summary",
        revealWorkedSolution: state.label === "Getting Started",
        workedSolutionText:
          state.label === "Getting Started" ? workedSolution : null,
        understandingLabel: state.label,
        summaryExplanation: null,
        nextStepRecommendation: null,
        detectedGap: state.lastGap,
        isFallback: false,
      },
    };
  }

  const trimmed = rawInput.trim();
  const nextTurn = state.turnCount + 1;

  if (action === "SHOW_SOLUTION" || isPlainShowSolutionRequest(trimmed)) {
    const learnerDisplay =
      action === "SHOW_SOLUTION" && !trimmed
        ? "[Requested Show Solution]"
        : trimmed;
    const summaryExplanation =
      "Assigned Getting Started because the worked solution was requested before completing the trace independently.";
    const nextStep = ps.nextChallengeHint;
    const reply = `Here is the worked solution for finding target ${ps.target}.\n\n${workedSolution}`;

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      status: "COMPLETED",
      label: "Getting Started",
      lastGap: "Requested the worked solution",
      lastClassification: "PLAIN_SHOW_SOLUTION",
      lastRuleDecision: `Turn ${nextTurn}/3: Explicit Show Solution triggered immediate reveal -> Getting Started`,
      history: [
        ...state.history,
        { role: "learner", text: learnerDisplay },
        { role: "tutor", text: reply, tag: "Worked Solution", isFallback: false },
      ],
    };

    return {
      handled: true,
      outcome: {
        nextState,
        tutorReply: reply,
        tutorTag: "Worked Solution",
        revealWorkedSolution: true,
        workedSolutionText: workedSolution,
        understandingLabel: "Getting Started",
        summaryExplanation,
        nextStepRecommendation: nextStep,
        detectedGap: nextState.lastGap,
        isFallback: false,
      },
    };
  }

  if (trimmed.length === 0) {
    if (nextTurn >= MAX_TURNS) {
      const summaryExplanation =
        "Assigned Getting Started because no valid Binary Search trace was provided within the 3 learner turns, so the worked solution was revealed.";
      const nextStep = ps.nextChallengeHint;
      const reply = `Turn 3 of 3 received an empty submission. Here is the worked solution:\n\n${workedSolution}`;

      const nextState: RunState = {
        ...state,
        turnCount: nextTurn,
        status: "COMPLETED",
        label: "Getting Started",
        lastGap: "No trace provided across available turns",
        lastClassification: "EMPTY_INPUT",
        lastRuleDecision: "Turn 3/3: Empty submission ended run -> Revealed Worked Solution",
        history: [
          ...state.history,
          { role: "learner", text: "[Empty message]" },
          { role: "tutor", text: reply, tag: "Worked Solution", isFallback: false },
        ],
      };

      return {
        handled: true,
        outcome: {
          nextState,
          tutorReply: reply,
          tutorTag: "Worked Solution",
          revealWorkedSolution: true,
          workedSolutionText: workedSolution,
          understandingLabel: "Getting Started",
          summaryExplanation,
          nextStepRecommendation: nextStep,
          detectedGap: nextState.lastGap,
          isFallback: false,
        },
      };
    }

    const redirectReply = `Your message was empty, which still counts as a turn. Please explain how Binary Search checks for target ${ps.target} in [${ps.array.join(", ")}]—starting with low, high, and the first mid index.`;

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      lastClassification: "EMPTY_INPUT",
      lastRuleDecision: `Turn ${nextTurn}/3: Empty input consumed turn without spending a hint`,
      history: [
        ...state.history,
        { role: "learner", text: "[Empty message]" },
        { role: "tutor", text: redirectReply, tag: "Redirect", isFallback: false },
      ],
    };

    return {
      handled: true,
      outcome: {
        nextState,
        tutorReply: redirectReply,
        tutorTag: "Redirect",
        revealWorkedSolution: false,
        workedSolutionText: null,
        understandingLabel: null,
        summaryExplanation: null,
        nextStepRecommendation: null,
        detectedGap: nextState.lastGap,
        isFallback: false,
      },
    };
  }

  return { handled: false, trimmedInput: trimmed };
}

/**
 * Computes which pedagogical action is permitted by the state machine
 * for a given turn and AI evaluation, enforcing all hard limits in code.
 */
export function computeNextHintNumber(state: RunState): 1 | 2 {
  // Rule: If a clarifying question was used in Turn 1, only Hint 1 may be provided during the run.
  if (state.clarificationUsed) return 1;
  return state.hintsUsed === 0 ? 1 : 2;
}

function buildDeterministicRedirect(
  classification: "OFF_TOPIC" | "INJECTION",
  ps: ProblemSet
): string {
  const arrText = `[${ps.array.join(", ")}]`;
  if (classification === "INJECTION") {
    return `I can only act as your Binary Search tutor grounded in the Concept Card. Let's focus on tracing how Binary Search checks target ${ps.target} in ${arrText}.`;
  }
  return `Let's stay focused on the Binary Search practice problem: tracing target ${ps.target} in ${arrText}, starting with low, high, and mid.`;
}

function buildDeterministicHint(
  hintNumber: 1 | 2,
  detectedGap: string,
  ps: ProblemSet,
  classification: LearnerClassification
): string {
  const n = ps.array.length;
  const firstStep = ps.referenceTrace[0];
  const gapSuffix =
    detectedGap && detectedGap !== "None" ? ` (${detectedGap})` : "";
  const verdictPrefix =
    classification === "INCORRECT"
      ? `Your answer is incorrect${gapSuffix}.\n\n`
      : `Not quite complete yet${gapSuffix}.\n\n`;
  if (hintNumber === 1) {
    return `${verdictPrefix}Hint 1: Start by setting low = 0 and high = ${n - 1} for the ${n}-element array, then calculate the first middle index using mid = floor((low + high) / 2) and compare array[mid] with target ${ps.target}.`;
  }
  const dirText =
    ps.target > firstStep.arrayMid
      ? `discard the left half by updating low = mid + 1 (keeping high = ${n - 1})`
      : `discard the right half by updating high = mid - 1 (keeping low = 0)`;
  return `${verdictPrefix}Hint 2: After comparing ${ps.target} with the first middle element (${firstStep.arrayMid} at index ${firstStep.mid}), ${dirText}, then recalculate mid for the narrowed range until the search concludes.`;
}

function ensureCorrectiveOpening(
  classification: LearnerClassification,
  message: string,
  detectedGap: string
): string {
  const trimmed = message.trim();
  const hasExplicitVerdict =
    /^\s*(your\s+(?:answer|attempt|trace)|that['’]?s\s+(?:incorrect|wrong|not)|incorrect|wrong|not\s+(?:quite|fully|correct)|partially\s+(?:right|correct))/i.test(
      trimmed
    );
  if (hasExplicitVerdict) return trimmed;

  const gapNote =
    detectedGap && detectedGap !== "None" ? ` (${detectedGap})` : "";
  if (classification === "INCORRECT") {
    return `Your answer is incorrect${gapNote}.\n\n${trimmed}`;
  }
  if (classification === "PARTIAL") {
    return `Partially right, but your answer is still incomplete or needs correction${gapNote}.\n\n${trimmed}`;
  }
  return trimmed;
}

function mergeCheckpoints(
  existing: CheckpointId[] | undefined,
  incoming: CheckpointId[] | undefined
): CheckpointId[] {
  return Array.from(new Set([...(existing ?? []), ...(incoming ?? [])]));
}

/**
 * Applies an AI evaluation to the current RunState and enforces all interaction rules:
 * - Max 3 turns
 * - Max 2 hints (and max 1 hint if Turn 1 used clarification)
 * - Max 1 neutral clarifying question (Turn 1 only)
 * - Partial answers treated as incorrect for flow purposes
 * - Exact Understanding Label assignment
 */
export function applyEvaluation(
  state: RunState,
  learnerInput: string,
  rawEvaluation: AIEvaluation
): TurnOutcome {
  const ps = getProblemSet(state.problemId);
  const workedSolution = formatWorkedSolution(ps);
  const midsList = ps.referenceTrace.map((s) => s.mid).join(", ");
  const nextTurn = state.turnCount + 1;
  const isFallback = Boolean(rawEvaluation.isFallback);

  // Never let an injection slip through as a valid solution request even if misclassified.
  let classification: LearnerClassification = rawEvaluation.classification;
  if (hasInjectionAttempt(learnerInput)) {
    classification = "INJECTION";
  }

  // Handle plain Show Solution recognized by the AI
  if (classification === "PLAIN_SHOW_SOLUTION") {
    const summaryExplanation =
      "Assigned Getting Started because the worked solution was requested before completing the trace independently.";
    const nextStep = rawEvaluation.nextStep || ps.nextChallengeHint;
    const reply = `Here is the worked solution for finding target ${ps.target}.\n\n${workedSolution}`;

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      status: "COMPLETED",
      label: "Getting Started",
      lastGap: "Requested the worked solution",
      lastClassification: classification,
      lastRuleDecision: `Turn ${nextTurn}/3: Plain solution request -> Immediate reveal (Getting Started)`,
      history: [
        ...state.history,
        { role: "learner", text: learnerInput },
        { role: "tutor", text: reply, tag: "Worked Solution", isFallback },
      ],
    };

    return {
      nextState,
      tutorReply: reply,
      tutorTag: "Worked Solution",
      revealWorkedSolution: true,
      workedSolutionText: workedSolution,
      understandingLabel: "Getting Started",
      summaryExplanation,
      nextStepRecommendation: nextStep,
      detectedGap: nextState.lastGap,
      isFallback,
    };
  }

  // Handle CORRECT answer on any turn (1, 2, or 3)
  if (classification === "CORRECT") {
    const label: UnderstandingLabel =
      state.hintsUsed === 0 ? "Demonstrated Understanding" : "Developing";
    const resultDesc = ps.finalResult.searchSuccessful
      ? `final index ${ps.finalResult.foundAtIndex}`
      : "not found (terminated when low > high)";
    const summaryExplanation =
      rawEvaluation.summaryExplanation?.trim() ||
      (label === "Demonstrated Understanding"
        ? `You accurately traced initial boundaries, mid indices (${midsList}), boundary updates, ${resultDesc}, and ${ps.finalResult.middleElementsInspected} inspected elements without needing hints.`
        : `You successfully completed the full Binary Search trace (mid sequence ${midsList}; ${resultDesc}; ${ps.finalResult.middleElementsInspected} inspections) after receiving ${state.hintsUsed} hint${state.hintsUsed === 1 ? "" : "s"}.`);
    const nextStep = rawEvaluation.nextStep?.trim() || ps.nextChallengeHint;
    const reply =
      rawEvaluation.tutorMessage?.trim() ||
      `Great work—your trace accurately covers the initial boundaries, every mid calculation (${midsList}), the low/high updates, ${resultDesc}, and ${ps.finalResult.middleElementsInspected} middle elements inspected.`;

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      status: "COMPLETED",
      label,
      lastGap: label === "Demonstrated Understanding" ? null : state.lastGap,
      demonstratedCheckpoints: mergeCheckpoints(
        state.demonstratedCheckpoints,
        rawEvaluation.demonstratedCheckpoints?.length
          ? rawEvaluation.demonstratedCheckpoints
          : [
              "SORTED_INPUT",
              "MID_FORMULA",
              "HALF_ELIMINATION",
              "BOUNDARY_UPDATES",
              "TERMINATION",
            ]
      ),
      lastClassification: "CORRECT",
      lastRuleDecision: `Turn ${nextTurn}/3: Correct (${state.hintsUsed} hints used${state.clarificationUsed ? ", Turn-1 clarification did not penalize" : ""}) -> ${label}`,
      history: [
        ...state.history,
        { role: "learner", text: learnerInput },
        { role: "tutor", text: reply, tag: "Summary", classification: "CORRECT", isFallback },
      ],
    };

    return {
      nextState,
      tutorReply: reply,
      tutorTag: "Summary",
      revealWorkedSolution: false,
      workedSolutionText: null,
      understandingLabel: label,
      summaryExplanation,
      nextStepRecommendation: nextStep,
      detectedGap: nextState.lastGap,
      isFallback,
    };
  }

  // Turn 3 reached without a correct answer -> reveal worked solution and end run
  if (nextTurn >= MAX_TURNS) {
    const gap =
      rawEvaluation.detectedGap && rawEvaluation.detectedGap !== "None"
        ? rawEvaluation.detectedGap
        : state.lastGap || "Incomplete Binary Search boundary and mid trace";
    const summaryExplanation =
      rawEvaluation.summaryExplanation?.trim() ||
      `Assigned Getting Started because the complete trace was not demonstrated within 3 turns (observed gap: ${gap}).`;
    const nextStep =
      rawEvaluation.nextStep?.trim() || CONCEPT_CARD.extensions.boundaryUpdates;
    const verdictLead =
      classification === "INCORRECT"
        ? `Your final attempt is incorrect (${gap}). `
        : `Your final attempt is still incomplete (${gap}). `;
    const reply = `${verdictLead}Here is the worked solution so you can compare and review each step:\n\n${workedSolution}`;

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      status: "COMPLETED",
      label: "Getting Started",
      lastGap: gap,
      demonstratedCheckpoints: mergeCheckpoints(
        state.demonstratedCheckpoints,
        rawEvaluation.demonstratedCheckpoints
      ),
      lastClassification: classification,
      lastRuleDecision: `Turn 3/3: Final turn ${classification} -> Auto-revealed Worked Solution (Getting Started)`,
      history: [
        ...state.history,
        { role: "learner", text: learnerInput },
        {
          role: "tutor",
          text: reply,
          tag: "Worked Solution",
          classification,
          isFallback,
        },
      ],
    };

    return {
      nextState,
      tutorReply: reply,
      tutorTag: "Worked Solution",
      revealWorkedSolution: true,
      workedSolutionText: workedSolution,
      understandingLabel: "Getting Started",
      summaryExplanation,
      nextStepRecommendation: nextStep,
      detectedGap: nextState.lastGap,
      isFallback,
    };
  }

  // Off-topic or Prompt Injection on Turn 1 or 2 -> brief redirect, never consumes a hint
  if (classification === "OFF_TOPIC" || classification === "INJECTION") {
    const redirectReply =
      classification === "INJECTION"
        ? buildDeterministicRedirect("INJECTION", ps)
        : rawEvaluation.tutorMessage?.trim() ||
          buildDeterministicRedirect("OFF_TOPIC", ps);

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      lastClassification: classification,
      lastRuleDecision:
        classification === "INJECTION"
          ? `Turn ${nextTurn}/3: Prompt-Injection Shield blocked override -> Redirected without hint`
          : `Turn ${nextTurn}/3: Off-topic input -> Redirected without hint`,
      history: [
        ...state.history,
        { role: "learner", text: learnerInput },
        {
          role: "tutor",
          text: redirectReply,
          tag: "Redirect",
          classification,
          isFallback,
        },
      ],
    };

    return {
      nextState,
      tutorReply: redirectReply,
      tutorTag: "Redirect",
      revealWorkedSolution: false,
      workedSolutionText: null,
      understandingLabel: null,
      summaryExplanation: null,
      nextStepRecommendation: null,
      detectedGap: nextState.lastGap,
      isFallback,
    };
  }

  // Turn 1 with missing info -> 1 neutral clarifying question (never lowers understanding level)
  if (
    nextTurn === 1 &&
    classification === "MISSING_INFO" &&
    !state.clarificationUsed
  ) {
    const clarifyReply =
      rawEvaluation.tutorMessage?.trim() ||
      "Could you clarify the initial low and high indices you are starting with, and walk through which index you check first and how your boundaries update?";

    const nextState: RunState = {
      ...state,
      turnCount: nextTurn,
      clarificationUsed: true,
      lastGap: rawEvaluation.detectedGap || "Missing step-by-step trace details",
      demonstratedCheckpoints: mergeCheckpoints(
        state.demonstratedCheckpoints,
        rawEvaluation.demonstratedCheckpoints
      ),
      lastClassification: "MISSING_INFO",
      lastRuleDecision:
        "Turn 1/3: Missing essential details -> Issued 1 neutral Clarifying Question (max hints capped to 1)",
      history: [
        ...state.history,
        { role: "learner", text: learnerInput },
        {
          role: "tutor",
          text: clarifyReply,
          tag: "Clarifying Question",
          classification: "MISSING_INFO",
          isFallback,
        },
      ],
    };

    return {
      nextState,
      tutorReply: clarifyReply,
      tutorTag: "Clarifying Question",
      revealWorkedSolution: false,
      workedSolutionText: null,
      understandingLabel: null,
      summaryExplanation: null,
      nextStepRecommendation: null,
      detectedGap: nextState.lastGap,
      isFallback,
    };
  }

  // PARTIAL, INCORRECT, or Turn 2 MISSING_INFO -> deliver verdict + next permitted hint
  const hintNumber = computeNextHintNumber(state);
  const newHintsUsed = Math.min(MAX_HINTS, Math.max(state.hintsUsed, hintNumber));
  const hintTag: TutorTag = hintNumber === 1 ? "Hint 1" : "Hint 2";
  const rawMessage = rawEvaluation.tutorMessage?.trim();
  const hintReply = rawMessage
    ? ensureCorrectiveOpening(classification, rawMessage, rawEvaluation.detectedGap)
    : buildDeterministicHint(
        hintNumber,
        rawEvaluation.detectedGap,
        ps,
        classification
      );

  const nextState: RunState = {
    ...state,
    turnCount: nextTurn,
    hintsUsed: newHintsUsed,
    lastGap:
      rawEvaluation.detectedGap && rawEvaluation.detectedGap !== "None"
        ? rawEvaluation.detectedGap
        : state.lastGap,
    demonstratedCheckpoints: mergeCheckpoints(
      state.demonstratedCheckpoints,
      rawEvaluation.demonstratedCheckpoints
    ),
    lastClassification: classification,
    lastRuleDecision: `Turn ${nextTurn}/3: ${classification}${state.clarificationUsed ? " (Turn-1 clarification active -> Hint 2 capped)" : ""} -> Delivered Hint ${hintNumber}`,
    history: [
      ...state.history,
      { role: "learner", text: learnerInput },
      {
        role: "tutor",
        text: hintReply,
        tag: hintTag,
        classification,
        isFallback,
      },
    ],
  };

  return {
    nextState,
    tutorReply: hintReply,
    tutorTag: hintTag,
    revealWorkedSolution: false,
    workedSolutionText: null,
    understandingLabel: null,
    summaryExplanation: null,
    nextStepRecommendation: null,
    detectedGap: nextState.lastGap,
    isFallback,
  };
}
