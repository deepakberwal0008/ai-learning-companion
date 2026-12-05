import TutorWorkspace from "@/components/TutorWorkspace";
import { createInitialRunState, sealRunState } from "@/lib/sessionToken";

export const dynamic = "force-dynamic";

export default function Home() {
  const initialState = createInitialRunState();
  const initialStateToken = sealRunState(initialState);

  return (
    <TutorWorkspace
      initialStateToken={initialStateToken}
      initialState={{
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
      }}
    />
  );
}
