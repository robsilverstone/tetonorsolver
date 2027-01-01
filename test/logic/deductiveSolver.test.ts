import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../src/puzzle/bruteForceSolver.ts";
import {
  needsBifurcation,
  solveByDeduction,
} from "../../src/logic/deductiveSolver.ts";
import { difficulties } from "../../src/puzzle/difficulty.ts";
import type { Puzzle } from "../../src/puzzle/puzzle.ts";
import { buildPuzzle } from "../../src/puzzle/puzzleBuilder.ts";
import {
  examplePuzzle,
  exampleSolutionLine,
  puzzleOfFours,
  puzzleWithManySolutions,
  puzzleWithNoSolution,
} from "../examplePuzzles.ts";
import { createSeededRandom } from "../seededRandom.ts";

function assertMatchesBruteForce(puzzle: Puzzle): void {
  const deducedSolutions = solveByDeduction(puzzle).solutions.map((solution) =>
    JSON.stringify(solution),
  );
  const bruteForceSolutions = findAllSolutions(puzzle).map((solution) =>
    JSON.stringify(solution),
  );
  assert.deepEqual(deducedSolutions.sort(), bruteForceSolutions.sort());
}

test("solves the example puzzle without guessing", () => {
  const result = solveByDeduction(examplePuzzle);
  assert.deepEqual(
    result.solutions.map((solution) => solution.line),
    [exampleSolutionLine],
  );
  assert.equal(needsBifurcation(result), false);
});

test("solves a grid of sixteen 4s without guessing", () => {
  const result = solveByDeduction(puzzleOfFours);
  assert.deepEqual(
    result.solutions.map((solution) => solution.line),
    [Array(16).fill(2)],
  );
  assert.equal(needsBifurcation(result), false);
});

test("guesses to find every solution when there are several", () => {
  assert.equal(
    needsBifurcation(solveByDeduction(puzzleWithManySolutions)),
    true,
  );
  assertMatchesBruteForce(puzzleWithManySolutions);
});

test("only a guess goes deeper, and by one level", () => {
  const { steps } = solveByDeduction(puzzleWithManySolutions);
  for (let index = 1; index < steps.length; index++) {
    const { techniqueName, placed, guessDepth } = steps[index];
    const previousDepth = steps[index - 1].guessDepth;
    if (techniqueName === "Bifurcation" && placed.length > 0) {
      assert.equal(guessDepth, previousDepth + 1);
    } else {
      assert.ok(guessDepth <= previousDepth);
    }
  }
});

test("finds nothing when there is no solution", () => {
  assert.deepEqual(solveByDeduction(puzzleWithNoSolution).solutions, []);
});

test(
  "agrees with brute force on built puzzles, with and without their " +
    "given numbers",
  () => {
    const random = createSeededRandom(1);
    const [, easy, medium] = difficulties;
    for (let count = 0; count < 100; count++) {
      const puzzle = buildPuzzle({
        // Easy puzzles are much quicker to build, so most of them are easy.
        difficulty: count % 5 === 0 ? medium : easy,
        blankCount: 12,
        random,
      });
      assertMatchesBruteForce(puzzle);
      assertMatchesBruteForce({ ...puzzle, line: Array(16).fill(null) });
    }
  },
);
