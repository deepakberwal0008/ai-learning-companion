# The AI Learning Companion — Teach, Don't Tell

An AI-powered Binary Search tutor that guides learners toward understanding through Socratic questioning and progressive hints rather than revealing answers prematurely.

## Purpose

Instead of acting as a generic Q&A chatbot, this application enforces a structured 3-turn tutoring experience grounded strictly in the **Binary Search Concept Card** (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`). Learners explain their trace, receive targeted feedback on specific misconceptions, and earn an evidence-based understanding summary with a personalized next step.

## Technology Stack

- **Frontend & Backend:** Next.js 16 (App Router, TypeScript) & Tailwind CSS
- **Generative AI:** Google Gemini API (`@google/genai`) using Structured JSON Outputs (`responseSchema`)
- **Validation & Security:** Zod schema validation + HMAC-SHA256 signed session tokens (`crypto`)
- **Testing:** Vitest (unit + API integration tests)
- **Hosting:** Vercel (serverless, zero database required, public no-login access)

## Setup Instructions

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your own keys:
   ```bash
   cp .env.example .env.local
   ```
   - `GEMINI_API_KEY`: Your free-tier Google AI Studio API key (kept strictly server-side).
   - `GEMINI_MODEL` (optional): Defaults to `gemini-3.5-flash-lite`.
   - `STATE_SECRET`: A random secret string used to HMAC-sign session tokens.
3. Run tests, lint, and local dev server:
   ```bash
   npm test
   npm run lint
   npm run dev
   ```
4. Open `http://localhost:3000`.

## AI Integration & Security

- All Gemini API calls run exclusively inside the server-side `POST /api/tutor` route (`src/lib/aiTutor.ts`); no API key is ever exposed to the browser.
- Gemini is configured with `responseMimeType: "application/json"` and a strict `responseSchema` validated by Zod.
- **Resilience:** Calls enforce a 12-second timeout with 1 automatic retry. If the provider is unavailable, unconfigured, or hits quota limits, a clearly labelled Concept-Card-grounded fallback (`Fallback Mode`) prevents crashes.
- **Anti-Spoiler & Prompt-Injection Defense:** Learner input is wrapped in `<learner_input>` tags, explicitly isolated from system rules, checked for override/extraction attempts (`INJECTION`), and sanitized so early hints or clarifications cannot leak the final answer (`index 5` or remaining `mid` values).

## Prompt Structure

`src/lib/aiTutor.ts` constructs:
1. **System Instruction:** Embeds the exact Concept Card notes, practice array (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`), reference trace (`mid` sequence `4, 6, 5`; `low = 5`, `high = 5`; index `5`; `3` inspections), 3 calibration examples, prompt-injection rules, and anti-spoiler constraints.
2. **User Prompt:** Supplies deterministic state context (`turnNumber`, `hintsUsed`, `clarificationPermitted`, `nextHintNumber`), conversation history (to avoid repeating hints), and the untrusted `<learner_input>`.

## Interaction Flow ("AI Evaluates, Code Governs")

Session state is sealed in an HMAC-SHA256 token (`src/lib/sessionToken.ts`) and governed deterministically by `src/lib/stateMachine.ts`:

- **Max 3 Learner Turns:** Every submitted message (including empty, off-topic, prompt-injection, or Show Solution requests) consumes 1 turn. No turns are permitted after Turn 3.
- **Turn 1:** Correct → immediate summary (`Demonstrated Understanding`). Essential details missing → up to 1 neutral clarifying question (never lowers understanding level). Incorrect or partial → Hint 1.
- **Turn 2:** Correct → summary. Incorrect/partial → Hint 2 (or Hint 1 only, if a clarification was used in Turn 1).
- **Turn 3:** Correct → summary (`Demonstrated Understanding` if 0 hints, else `Developing`). Incorrect/partial/invalid → reveals the worked reference solution table + `Getting Started` summary + targeted next step.
- **Off-topic / Empty / Injection:** Brief redirect; consumes a turn but never consumes a hint or clarification.
- **Show Solution / Start New Run:** Plain `"Show me the answer"` or the **Show Solution** button reveals the solution immediately (`Getting Started`). **Start New Run** calls `POST /api/session` to reset all counters and context cleanly.

## Known Limitations & Stretch Extensions

- Scoped strictly to the supplied Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) per challenge rules.
- Includes two non-intrusive stretch extensions:
  - **Visual Explanations:** Post-run interactive step-by-step Binary Search trace replay (`src/components/BinarySearchVisualizer.tsx`), unlocked only after a run completes.
  - **Isolated Code Sandbox:** Optional browser-only Web Worker sandbox (`src/components/CodeSandboxStretch.tsx`) with a 500ms timeout and blocked network APIs testing all 6 supplied test cases without touching the server.
- If `GEMINI_API_KEY` is missing or rate-limited, the tutor switches to a deterministic rule-based fallback (clearly marked in the UI) until the provider recovers.
