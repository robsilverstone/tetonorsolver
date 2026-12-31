import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findAllSolutions,
  hasExactlyOneSolution,
} from "../../src/puzzle/bruteForceSolver.ts";
import type { Puzzle, Solution } from "../../src/puzzle/puzzle.ts";
import {
  examplePuzzle,
  exampleSolutionLine,
  puzzleOfFours,
  puzzleWithManySolutions,
  puzzleWithNoSolution,
} from "../examplePuzzles.ts";

function assertFollowsRules(puzzle: Puzzle, solution: Solution): void {
  const usedCells = solution.placements.flatMap(({ sumCell, productCell }) => [
    sumCell,
    productCell,
  ]);
  assert.equal(new Set(usedCells).size, 16);
  for (const { smaller, larger, sumCell, productCell } of solution.placements) {
    assert.equal(smaller + larger, puzzle.grid[sumCell]);
    assert.equal(smaller * larger, puzzle.grid[productCell]);
  }

  const pairNumbers = solution.placements.flatMap(({ smaller, larger }) => [
    smaller,
    larger,
  ]);
  assert.deepEqual(
    pairNumbers.sort((first, second) => first - second),
    solution.line,
  );
  puzzle.line.forEach((entry, index) =>
    assert.ok(entry === null || entry === solution.line[index]),
  );
}

test("solves the example puzzle", () => {
  const solutions = findAllSolutions(examplePuzzle);
  assert.equal(solutions.length, 1);
  assert.deepEqual(solutions[0].line, exampleSolutionLine);
  assertFollowsRules(examplePuzzle, solutions[0]);
  assert.equal(hasExactlyOneSolution(examplePuzzle), true);
});

test("solves a grid of sixteen 4s", () => {
  const solutions = findAllSolutions(puzzleOfFours);
  assert.deepEqual(
    solutions.map((solution) => solution.line),
    [Array(16).fill(2)],
  );
  assertFollowsRules(puzzleOfFours, solutions[0]);
});

test("never uses a single 4 as both the sum and the product of 2 and 2", () => {
  // Two of the 4s pair up as 2 and 2, which leaves the third with nothing to pair with.
  const grid = [4, 4, 4, 10, 24, 11, 30, 13, 42, 15, 56, 17, 72, 19, 90, 10];
  const puzzle = { grid, line: Array(16).fill(null) };
  assert.deepEqual(findAllSolutions(puzzle), []);
  assert.equal(hasExactlyOneSolution(puzzle), false);
});

test("finds every solution once, even when the grid repeats numbers", () => {
  const solutions = findAllSolutions(puzzleWithManySolutions);
  assert.equal(solutions.length, 112);
  assert.equal(
    new Set(solutions.map((solution) => JSON.stringify(solution))).size,
    112,
  );
  solutions.forEach((solution) =>
    assertFollowsRules(puzzleWithManySolutions, solution),
  );
  assert.equal(hasExactlyOneSolution(puzzleWithManySolutions), false);
});

test(
  "swapping two identical grid numbers does not make " + "another solution",
  () => {
    // Either 16 can go with either 15, but the pairs are 1 and 15 both times.
    const grid = [
      16, 15, 16, 15, 28, 132, 34, 120, 18, 65, 24, 140, 23, 132, 20, 51,
    ];
    const puzzle = { grid, line: Array(16).fill(null) };
    assert.equal(findAllSolutions(puzzle).length, 1);
    assert.equal(hasExactlyOneSolution(puzzle), true);
  },
);

test("finds nothing when there is no solution", () => {
  assert.deepEqual(findAllSolutions(puzzleWithNoSolution), []);
  assert.equal(hasExactlyOneSolution(puzzleWithNoSolution), false);
});
