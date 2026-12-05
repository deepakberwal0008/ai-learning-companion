export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrayMid: number;
  decision: string;
}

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
    array: [3, 8, 12, 17, 23, 31, 38, 42, 56] as const,
    target: 31,
    requirements: [
      "The initial values of low and high.",
      "The mid index and corresponding array element in every iteration.",
      "How low or high changes after each comparison.",
      "The final index at which the target is found.",
      "The number of middle elements inspected.",
    ],
  },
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
  ] satisfies TraceStep[],
  finalResult: {
    target: 31,
    foundAtIndex: 5,
    middleElementsInspected: 3,
    searchSuccessful: true,
  },
  evaluationCheckpoints: [
    "Why Binary Search requires sorted input.",
    "How the middle index is calculated.",
    "Why one half of the search range can be discarded.",
    "How low and high are updated.",
    "Why the algorithm terminates when the target is found or the search range becomes invalid.",
  ],
  extensions: {
    absentTarget:
      "Try tracing Binary Search on the same array for an absent target such as 20, observing how low > high causes the search to terminate.",
    boundaryUpdates:
      "Practice updating low = mid + 1 and high = mid - 1 step by step with mid = floor((low + high) / 2) on a sorted array.",
    firstMiddleCheck:
      "Practice calculating the initial boundaries (low = 0, high = n - 1) and the first middle index mid = floor((low + high) / 2) before comparing with the target.",
  },
} as const;

export const WORKED_SOLUTION_TEXT = [
  "Worked Reference Solution (Array [3, 8, 12, 17, 23, 31, 38, 42, 56], Target = 31):",
  "• Initial boundaries: low = 0, high = 8.",
  "• Iteration 1: mid = floor((0 + 8) / 2) = 4 → array[4] = 23. Since 31 > 23, search the right half: low = 5 (high stays 8).",
  "• Iteration 2: mid = floor((5 + 8) / 2) = 6 → array[6] = 38. Since 31 < 38, search the left half: high = 5 (low stays 5).",
  "• Iteration 3: mid = floor((5 + 5) / 2) = 5 → array[5] = 31. Target found!",
  "• Final Result: Target 31 is found at index 5 after inspecting 3 middle elements (indices 4, 6, 5).",
].join("\n");
