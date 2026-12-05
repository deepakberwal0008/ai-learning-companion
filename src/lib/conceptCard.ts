export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrayMid: number;
  decision: string;
}

export interface ProblemSet {
  id: string;
  shortLabel: string;
  title: string;
  difficulty: string;
  array: readonly number[];
  target: number;
  referenceTrace: TraceStep[];
  finalResult: {
    target: number;
    foundAtIndex: number;
    middleElementsInspected: number;
    searchSuccessful: boolean;
  };
  nextChallengeHint: string;
}

export const PROBLEM_SETS: ProblemSet[] = [
  {
    id: "core-31",
    shortLabel: "Set 1 · Core (31)",
    title: "Right-then-left convergence",
    difficulty: "Core",
    array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
    target: 31,
    referenceTrace: [
      {
        iteration: 1,
        low: 0,
        high: 8,
        mid: 4,
        arrayMid: 23,
        decision: "31 is greater. Set low = 5",
      },
      {
        iteration: 2,
        low: 5,
        high: 8,
        mid: 6,
        arrayMid: 38,
        decision: "31 is smaller. Set high = 5",
      },
      {
        iteration: 3,
        low: 5,
        high: 5,
        mid: 5,
        arrayMid: 31,
        decision: "Target found",
      },
    ],
    finalResult: {
      target: 31,
      foundAtIndex: 5,
      middleElementsInspected: 3,
      searchSuccessful: true,
    },
    nextChallengeHint:
      "Try Set 3 (Target 20 · Not Found) to see how low > high terminates when a value is missing.",
  },
  {
    id: "left-9",
    shortLabel: "Set 2 · Left (9)",
    title: "Early left-half match",
    difficulty: "Practice",
    array: [4, 9, 14, 19, 25, 34, 41, 50, 62],
    target: 9,
    referenceTrace: [
      {
        iteration: 1,
        low: 0,
        high: 8,
        mid: 4,
        arrayMid: 25,
        decision: "9 is smaller. Set high = 3",
      },
      {
        iteration: 2,
        low: 0,
        high: 3,
        mid: 1,
        arrayMid: 9,
        decision: "Target found",
      },
    ],
    finalResult: {
      target: 9,
      foundAtIndex: 1,
      middleElementsInspected: 2,
      searchSuccessful: true,
    },
    nextChallengeHint:
      "Nice! Now try Set 4 (Edge Case Target 71) to trace an even-length array all the way to the last element.",
  },
  {
    id: "absent-20",
    shortLabel: "Set 3 · Missing (20)",
    title: "Absent target termination (low > high)",
    difficulty: "Trap Check",
    array: [5, 11, 16, 22, 29, 35, 44, 53, 60],
    target: 20,
    referenceTrace: [
      {
        iteration: 1,
        low: 0,
        high: 8,
        mid: 4,
        arrayMid: 29,
        decision: "20 is smaller. Set high = 3",
      },
      {
        iteration: 2,
        low: 0,
        high: 3,
        mid: 1,
        arrayMid: 11,
        decision: "20 is greater. Set low = 2",
      },
      {
        iteration: 3,
        low: 2,
        high: 3,
        mid: 2,
        arrayMid: 16,
        decision: "20 is greater. Set low = 3",
      },
      {
        iteration: 4,
        low: 3,
        high: 3,
        mid: 3,
        arrayMid: 22,
        decision: "20 is smaller. Set high = 2 (low > high -> Not found)",
      },
    ],
    finalResult: {
      target: 20,
      foundAtIndex: -1,
      middleElementsInspected: 4,
      searchSuccessful: false,
    },
    nextChallengeHint:
      "Great termination analysis! Try Set 4 (Target 71) on an even-length 10-element array next.",
  },
  {
    id: "edge-71",
    shortLabel: "Set 4 · Edge (71)",
    title: "Even-length array rightmost target",
    difficulty: "Challenge",
    array: [2, 7, 13, 18, 24, 30, 39, 47, 58, 71],
    target: 71,
    referenceTrace: [
      {
        iteration: 1,
        low: 0,
        high: 9,
        mid: 4,
        arrayMid: 24,
        decision: "71 is greater. Set low = 5",
      },
      {
        iteration: 2,
        low: 5,
        high: 9,
        mid: 7,
        arrayMid: 47,
        decision: "71 is greater. Set low = 8",
      },
      {
        iteration: 3,
        low: 8,
        high: 9,
        mid: 8,
        arrayMid: 58,
        decision: "71 is greater. Set low = 9",
      },
      {
        iteration: 4,
        low: 9,
        high: 9,
        mid: 9,
        arrayMid: 71,
        decision: "Target found",
      },
    ],
    finalResult: {
      target: 71,
      foundAtIndex: 9,
      middleElementsInspected: 4,
      searchSuccessful: true,
    },
    nextChallengeHint:
      "You've handled odd, even, missing, and edge boundaries. Open Code Sandbox to write and test binarySearch() yourself!",
  },
];

export function getProblemSet(problemId?: string | null): ProblemSet {
  return PROBLEM_SETS.find((p) => p.id === problemId) ?? PROBLEM_SETS[0];
}

export function formatWorkedSolution(ps: ProblemSet): string {
  const n = ps.array.length;
  const header = `Worked Reference Solution (Array [${ps.array.join(", ")}], Target = ${ps.target}):`;
  const initLine = `• Initial boundaries: low = 0, high = ${n - 1}.`;
  const stepLines = ps.referenceTrace.map(
    (step) =>
      `• Iteration ${step.iteration}: mid = floor((${step.low} + ${step.high}) / 2) = ${step.mid} → array[${step.mid}] = ${step.arrayMid}. ${step.decision}.`
  );
  const mids = ps.referenceTrace.map((s) => s.mid).join(", ");
  const finalLine = ps.finalResult.searchSuccessful
    ? `• Final Result: Target ${ps.target} is found at index ${ps.finalResult.foundAtIndex} after inspecting ${ps.finalResult.middleElementsInspected} middle elements (indices ${mids}).`
    : `• Final Result: Target ${ps.target} is not present (terminated when low > high; index -1) after inspecting ${ps.finalResult.middleElementsInspected} middle elements (indices ${mids}).`;

  return [header, initLine, ...stepLines, finalLine].join("\n");
}

const CORE_PROBLEM = PROBLEM_SETS[0];

export const CONCEPT_CARD = {
  title: "Concept Card — Binary Search",
  learningObjective:
    "Explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.",
  whatIsBinarySearch:
    "Binary Search is an efficient searching algorithm used to find an element in a sorted collection. Instead of checking every element one by one, it repeatedly divides the search range into two halves.",
  steps: [
    "Initialise low to the first index and high to the last index.",
    "Calculate the middle index: mid = floor((low + high) / 2).",
    "Compare the middle element with the target: if equal, found; if smaller than target, set low = mid + 1; if greater than target, set high = mid - 1.",
    "Repeat while low <= high.",
    "If low > high, the target is not present.",
  ],
  importantPoints: [
    "The input must be sorted in ascending order.",
    "Array indexing starts from zero.",
    "Each iteration eliminates approximately half of the remaining search range.",
    "Time complexity: O(log n).",
    "Auxiliary space for the iterative approach: O(1).",
    "All array elements are distinct.",
  ],
  practiceProblem: {
    array: CORE_PROBLEM.array,
    target: CORE_PROBLEM.target,
    requirements: [
      "The initial values of low and high.",
      "The mid index and corresponding array element in every iteration.",
      "How low or high changes after each comparison.",
      "The final index at which the target is found (or why it terminates if absent).",
      "The number of middle elements inspected.",
    ],
  },
  referenceTrace: CORE_PROBLEM.referenceTrace satisfies TraceStep[],
  finalResult: CORE_PROBLEM.finalResult,
  evaluationCheckpoints: [
    "Why Binary Search requires sorted input.",
    "How the middle index is calculated.",
    "Why one half of the search range can be discarded.",
    "How low and high are updated.",
    "Why the algorithm terminates when the target is found or the search range becomes invalid.",
  ],
  extensions: {
    absentTarget:
      "Try tracing Binary Search on Set 3 for an absent target (20), observing how low > high causes the search to terminate.",
    boundaryUpdates:
      "Practice updating low = mid + 1 and high = mid - 1 step by step with mid = floor((low + high) / 2) on a sorted array.",
    firstMiddleCheck:
      "Practice calculating the initial boundaries (low = 0, high = n - 1) and the first middle index mid = floor((low + high) / 2) before comparing with the target.",
  },
} as const;

export const WORKED_SOLUTION_TEXT = formatWorkedSolution(CORE_PROBLEM);
