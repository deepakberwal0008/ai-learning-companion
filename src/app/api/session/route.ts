import { NextResponse } from "next/server";
import { getProblemSet } from "@/lib/conceptCard";
import { createInitialRunState, sealRunState } from "@/lib/sessionToken";

export async function POST(request?: Request) {
  let requestedProblemId: string | undefined;
  if (request) {
    try {
      const body = (await request.json()) as { problemId?: string };
      if (body && typeof body.problemId === "string") {
        requestedProblemId = body.problemId;
      }
    } catch {
      // Empty JSON body is fine; defaults to core-31
    }
  }

  const problemSet = getProblemSet(requestedProblemId);
  const initialState = createInitialRunState(problemSet.id);
  const stateToken = sealRunState(initialState);

  return NextResponse.json({
    stateToken,
    state: {
      runId: initialState.runId,
      problemId: initialState.problemId,
      turnCount: initialState.turnCount,
      hintsUsed: initialState.hintsUsed,
      clarificationUsed: initialState.clarificationUsed,
      status: initialState.status,
      label: initialState.label,
      demonstratedCheckpoints: initialState.demonstratedCheckpoints ?? [],
      lastClassification: initialState.lastClassification ?? null,
      lastRuleDecision: initialState.lastRuleDecision ?? null,
      history: initialState.history,
    },
  });
}
