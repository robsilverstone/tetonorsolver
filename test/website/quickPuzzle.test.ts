import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../src/puzzle/bruteForceSolver.ts";
import { difficulties } from "../../src/puzzle/difficulty.ts";
import { assertValidPuzzle } from "../../src/puzzle/puzzle.ts";
import { buildPuzzle } from "../../src/puzzle/puzzleBuilder.ts";
import { solveByDeduction } from "../../src/logic/deductiveSolver.ts";
import {
  createBoardFromPuzzle,
  createEmptyBoard,
  isStillOnBoard,
} from "../../src/website/board/board.ts";
import { isFinished, selectPair } from "../../src/website/board/pairChoices.ts";
import { solveBoard } from "../../src/website/solving/boardSolver.ts";
import { findHint } from "../../src/website/solving/hintWriter.ts";
import { createSeededRandom } from "../seededRandom.ts";

const [quick] = difficulties;
const puzzle = buildPuzzle({
  difficulty: quick,
  random: createSeededRandom(1),
});

test("solves a quick puzzle, which has three pairs", () => {
  const solutions = findAllSolutions(puzzle);
  assert.equal(solutions.length, 1);
  assert.equal(solutions[0].placements.length, 3);
  assert.deepEqual(solveByDeduction(puzzle).solutions, solutions);
  assert.ok("solutions" in solveBoard(createBoardFromPuzzle(puzzle)));
});

test("a quick puzzle is finished once its three pairs are found", () => {
  let board = createBoardFromPuzzle(puzzle);
  for (const pair of findAllSolutions(puzzle)[0].placements) {
    assert.ok(!isFinished(board));
    assert.ok("parts" in findHint(board));
    board = selectPair(board, pair.sumCell, pair);
  }
  assert.ok(isFinished(board));
  assert.deepEqual(findHint(board), { problem: "You have found every pair." });
});

test("the bottom strip must be as long as the grid", () => {
  const line = Array(16).fill(null);
  assert.throws(
    () => assertValidPuzzle({ ...puzzle, line }),
    /bottom strip must have 6/,
  );
});

test("a board can be compared with one of another size", () => {
  const board = createBoardFromPuzzle(puzzle);
  const largerBoard = createBoardFromPuzzle(
    buildPuzzle({ difficulty: difficulties[1], random: createSeededRandom(1) }),
  );
  assert.ok(!isStillOnBoard(largerBoard, board));
  assert.ok(!isStillOnBoard(board, largerBoard));
  assert.ok(!isStillOnBoard(board, createEmptyBoard()));
});
