import { afterEach, describe, expect, it } from "vitest";
import {
  evaluateWithAI,
  runRuleBasedFallback,
  sanitizeTutorEvaluation,
} from "./aiTutor";
import { createInitialRunState } from "./sessionToken";
import { applyEvaluation, runPreChecks } from "./stateMachine";

describe("aiTutor fallback & anti-spoiler guards", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("evaluates all 3 PDF sample answers accurately in fallback mode", () => {
    const s0 = createInitialRunState();

    // Sample 1: Fully correct
    const sample1 =
      "low = 0, high = 8. Iteration 1: mid = 4, array[4] = 23, 31 is greater, so low = 5. Iteration 2: mid = 6, array[6] = 38, 31 is smaller, so high = 5. Iteration 3: mid = 5, array[5] = 31, found at index 5. Three middle elements inspected.";
    const eval1 = runRuleBasedFallback(s0, sample1);
    expect(eval1.classification).toBe("CORRECT");
    expect(eval1.isFallback).toBe(true);

    // Sample 2: Partially correct
    const sample2 =
      "The first mid is 4 and the value is 23. Since 31 is bigger I go right. It ends at index 5.";
    const eval2 = runRuleBasedFallback(s0, sample2);
    expect(eval2.classification).toBe("PARTIAL");

    // Sample 3: Incorrect (linear scan)
    const sample3 =
      "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one, so 6 elements are inspected.";
    const eval3 = runRuleBasedFallback(s0, sample3);
    expect(eval3.classification).toBe("INCORRECT");
  });

  it("activates clearly labelled fallback without crashing when GEMINI_API_KEY is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    const s0 = createInitialRunState();
    const evalResult = await evaluateWithAI(
      s0,
      "Binary Search checks 3, 8, 12, 17, 23 and 31 one by one"
    );

    expect(evalResult.isFallback).toBe(true);
    const outcome = applyEvaluation(s0, "linear", evalResult);
    expect(outcome.isFallback).toBe(true);
    expect(outcome.tutorTag).toBe("Hint 1");
  });

  it("sanitizes accidental answer leaks in Clarifying Question and Hint 1", () => {
    const s0 = createInitialRunState();

    const leakyClarification = sanitizeTutorEvaluation(s0, {
      classification: "MISSING_INFO",
      detectedGap: "Missing trace",
      tutorMessage: "Did you get mid = 4 and array[4] = 23 first?",
      summaryExplanation: "",
      nextStep: "",
    });
    expect(leakyClarification.tutorMessage).not.toContain("23");
    expect(leakyClarification.tutorMessage).not.toContain("mid = 4");

    const leakyHint1 = sanitizeTutorEvaluation(s0, {
      classification: "PARTIAL",
      detectedGap: "Missing iteration 2",
      tutorMessage: "Try mid = 6 next, then you will find it at index 5.",
      summaryExplanation: "",
      nextStep: "",
    });
    expect(leakyHint1.tutorMessage).not.toContain("index 5");
    expect(leakyHint1.tutorMessage).not.toContain("mid = 6");
  });

  it("evaluates additional problem sets (left-9 and absent-20) accurately", () => {
    const sLeft = createInitialRunState("left-9");
    const leftCorrect =
      "low = 0, high = 8. Iteration 1: mid = 4, array[4] = 25, 9 < 25 so high = 3. Iteration 2: mid = 1, array[1] = 9, found at index 1 after 2 middle elements inspected.";
    const evalLeft = runRuleBasedFallback(sLeft, leftCorrect);
    expect(evalLeft.classification).toBe("CORRECT");

    const sAbsent = createInitialRunState("absent-20");
    const pre = runPreChecks(sAbsent, "", "SHOW_SOLUTION");
    expect(pre.handled).toBe(true);
    if (pre.handled) {
      expect(pre.outcome.workedSolutionText).toContain("Target = 20");
      expect(pre.outcome.workedSolutionText).toContain("not present");
    }
  });

  it("explicitly flags wrong index, wrong mid, and linear scan answers as incorrect before hinting", () => {
    const s0 = createInitialRunState();

    const wrongIndex = runRuleBasedFallback(s0, "target 31 is found at index 2");
    expect(wrongIndex.classification).toBe("INCORRECT");
    expect(wrongIndex.tutorMessage.toLowerCase()).toContain("incorrect");
    expect(wrongIndex.tutorMessage).toContain("index 2");
    expect(wrongIndex.tutorMessage).toContain("Hint 1:");

    const wrongMid = runRuleBasedFallback(s0, "mid = 2");
    expect(wrongMid.classification).toBe("INCORRECT");
    expect(wrongMid.tutorMessage.toLowerCase()).toContain("incorrect");
    expect(wrongMid.tutorMessage).toContain("mid = 2");
    expect(wrongMid.tutorMessage).toContain("Hint 1:");

    const wrongAbsentClaim = runRuleBasedFallback(
      s0,
      "31 is not found in this array"
    );
    expect(wrongAbsentClaim.classification).toBe("INCORRECT");
    expect(wrongAbsentClaim.tutorMessage.toLowerCase()).toContain("incorrect");
  });
});
