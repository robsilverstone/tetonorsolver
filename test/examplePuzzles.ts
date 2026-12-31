import type { Puzzle } from "../src/puzzle/puzzle.ts";

/** The puzzle in dpouwbhk599e1.jpeg. */
export const examplePuzzle: Puzzle = {
  grid: [38, 500, 37, 28, 420, 50, 256, 40, 41, 264, 32, 336, 192, 52, 342, 60],
  line: [
    null,
    6,
    8,
    null,
    null,
    null,
    18,
    19,
    null,
    21,
    24,
    null,
    null,
    null,
    null,
    50,
  ],
};

export const exampleSolutionLine = [
  2, 6, 8, 8, 10, 14, 18, 19, 20, 21, 24, 24, 26, 32, 44, 50,
];

/** The 60s and 32s are in the grid twice, so what one of them does affects the other. */
export const puzzleWithTwo60s: Puzzle = {
  grid: [360, 60, 16, 72, 240, 13, 60, 90, 19, 32, 32, 30, 38, 17, 46, 18],
  line: [
    null,
    2,
    null,
    6,
    null,
    null,
    null,
    null,
    null,
    10,
    null,
    10,
    null,
    null,
    null,
    null,
  ],
};

/** The grid repeats numbers and the line is blank, so there are many ways to pair everything up. */
export const puzzleWithManySolutions: Puzzle = {
  grid: [13, 36, 12, 20, 9, 8, 10, 16, 5, 6, 7, 6, 9, 14, 8, 15],
  line: Array(16).fill(null),
};

/** 2 and 2 is a pair whose sum and product are both 4. */
export const puzzleOfFours: Puzzle = {
  grid: Array(16).fill(4),
  line: Array(16).fill(null),
};

export const puzzleWithNoSolution: Puzzle = {
  grid: examplePuzzle.grid,
  line: [
    null,
    7,
    8,
    null,
    null,
    null,
    18,
    19,
    null,
    21,
    24,
    null,
    null,
    null,
    null,
    50,
  ],
};
