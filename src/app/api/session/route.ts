import { NextResponse } from "next/server";
import { createInitialRunState, sealRunState } from "@/lib/sessionToken";

export async function POST() {
  const initialState = createInitialRunState();
  const stateToken = sealRunState(initialState);

  return NextResponse.json({
    stateToken,
    state: {
      runId: initialState.runId,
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
