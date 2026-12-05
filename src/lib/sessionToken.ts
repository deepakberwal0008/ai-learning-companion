import crypto from "node:crypto";
import { z } from "zod";

export const UnderstandingLabelSchema = z.enum([
  "Demonstrated Understanding",
  "Developing",
  "Getting Started",
]);

export type UnderstandingLabel = z.infer<typeof UnderstandingLabelSchema>;

export const TutorTagSchema = z.enum([
  "Clarifying Question",
  "Hint 1",
  "Hint 2",
  "Redirect",
  "Worked Solution",
  "Summary",
]);

export type TutorTag = z.infer<typeof TutorTagSchema>;

export const HistoryEntrySchema = z.object({
  role: z.enum(["learner", "tutor"]),
  text: z.string(),
  tag: TutorTagSchema.optional(),
  classification: z.string().optional(),
  isFallback: z.boolean().optional(),
});

export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

export const CheckpointIdSchema = z.enum([
  "SORTED_INPUT",
  "MID_FORMULA",
  "HALF_ELIMINATION",
  "BOUNDARY_UPDATES",
  "TERMINATION",
]);

export type CheckpointId = z.infer<typeof CheckpointIdSchema>;

export const RunStateSchema = z.object({
  runId: z.string().min(1),
  problemId: z.string().optional().default("core-31"),
  turnCount: z.number().int().min(0).max(3),
  hintsUsed: z.number().int().min(0).max(2),
  clarificationUsed: z.boolean(),
  status: z.enum(["ACTIVE", "COMPLETED"]),
  label: UnderstandingLabelSchema.nullable(),
  lastGap: z.string().nullable(),
  demonstratedCheckpoints: z.array(CheckpointIdSchema).optional().default([]),
  lastClassification: z.string().nullable().optional().default(null),
  lastRuleDecision: z.string().nullable().optional().default(null),
  history: z.array(HistoryEntrySchema).max(20),
});

export type RunState = z.infer<typeof RunStateSchema>;

function getSigningSecret(): string {
  return (
    process.env.STATE_SECRET ||
    "binary-search-tutor-dev-secret-change-in-production"
  );
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createInitialRunState(problemId = "core-31"): RunState {
  return {
    runId: crypto.randomUUID(),
    problemId,
    turnCount: 0,
    hintsUsed: 0,
    clarificationUsed: false,
    status: "ACTIVE",
    label: null,
    lastGap: null,
    demonstratedCheckpoints: [],
    lastClassification: null,
    lastRuleDecision: null,
    history: [],
  };
}

export function sealRunState(state: RunState): string {
  const payload = Buffer.from(JSON.stringify(state), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function unsealRunState(token: string): RunState | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = signPayload(payload);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    const parsed = RunStateSchema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
