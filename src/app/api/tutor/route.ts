import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateWithAI } from "@/lib/aiTutor";
import {
  createInitialRunState,
  sealRunState,
  unsealRunState,
} from "@/lib/sessionToken";
import { applyEvaluation, runPreChecks } from "@/lib/stateMachine";

const TutorRequestSchema = z.object({
  stateToken: z.string().optional(),
  message: z.string().max(4000).optional().default(""),
  action: z.enum(["SUBMIT", "SHOW_SOLUTION"]).optional().default("SUBMIT"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = TutorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Malformed request payload." },
      { status: 400 }
    );
  }

  const { stateToken, message, action } = parsed.data;
  const currentState = stateToken
    ? unsealRunState(stateToken)
    : createInitialRunState();

  if (!currentState) {
    return NextResponse.json(
      {
        error:
          "Session state could not be verified. Please click Start New Run.",
      },
      { status: 400 }
    );
  }

  const preCheck = runPreChecks(currentState, message, action);
  const outcome = preCheck.handled
    ? preCheck.outcome
    : applyEvaluation(
        currentState,
        preCheck.trimmedInput,
        await evaluateWithAI(currentState, preCheck.trimmedInput)
      );

  const nextToken = sealRunState(outcome.nextState);

  return NextResponse.json({
    stateToken: nextToken,
    state: {
      runId: outcome.nextState.runId,
      problemId: outcome.nextState.problemId ?? "core-31",
      turnCount: outcome.nextState.turnCount,
      hintsUsed: outcome.nextState.hintsUsed,
      clarificationUsed: outcome.nextState.clarificationUsed,
      status: outcome.nextState.status,
      label: outcome.nextState.label,
      demonstratedCheckpoints: outcome.nextState.demonstratedCheckpoints ?? [],
      lastClassification: outcome.nextState.lastClassification ?? null,
      lastRuleDecision: outcome.nextState.lastRuleDecision ?? null,
      history: outcome.nextState.history,
    },
    tutorReply: outcome.tutorReply,
    tutorTag: outcome.tutorTag,
    revealWorkedSolution: outcome.revealWorkedSolution,
    workedSolutionText: outcome.workedSolutionText,
    understandingLabel: outcome.understandingLabel,
    summaryExplanation: outcome.summaryExplanation,
    nextStepRecommendation: outcome.nextStepRecommendation,
    detectedGap: outcome.detectedGap,
    isFallback: outcome.isFallback,
  });
}
