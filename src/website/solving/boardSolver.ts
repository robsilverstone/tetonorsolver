import {
  findAllSolutions,
  generateSolutions,
} from "../../puzzle/bruteForceSolver.ts";
import { assertValidPuzzle } from "../../puzzle/puzzle.ts";
import type { LineEntry, Puzzle } from "../../puzzle/puzzle.ts";
import { createInitialState } from "../../logic/solverState.ts";
import {
  findEnteredLine,
  findGivenLine,
  incompleteGridProblem,
} from "../board/board.ts";
import type { Board } from "../board/board.ts";
import { findClosestSolution, removeClashes } from "./closestSolution.ts";
import { layOutSolution } from "./solutionLayout.ts";
import type { Clashes, PairLayout } from "./solutionLayout.ts";
import { explainSolution } from "./solutionPath.ts";
import type { SolutionStage } from "./solutionPath.ts";

/** Something the player needs to know or put right first. */
export type Problem = { problem: string };

export const noSolutionProblem: Problem = {
  problem:
    "This puzzle has no solution. Check the numbers in the grid " +
    "and the bottom strip.",
};

export type SolvedBoard = {
  /** The board without any of the player's mistakes. */
  correctBoard: Board;
  solutions: PairLayout[][];
};

/** Checks a puzzle before it is stored. Returns null if there is nothing wrong with it. */
export function findProblemWithPuzzle(board: Board): Problem | null {
  const puzzle = createPuzzle(board, findEnteredLine(board));
  if ("problem" in puzzle) {
    return puzzle;
  }
  const isSolvable = !generateSolutions(puzzle).next().done;
  return isSolvable ? null : noSolutionProblem;
}

export type CorrectedBoard = {
  /** The board without any of the player's mistakes. */
  correctBoard: Board;
  /** The mistakes that were taken out. */
  clashes: Clashes;
};

/**
 * Takes out any mistakes, going by the solution that is closest to what the player has filled in. The only thing that can go
 * wrong is the puzzle itself.
 */
export function removeMistakes(board: Board): CorrectedBoard | Problem {
  // The player may have changed the puzzle's own line numbers, so this goes back to the ones that were stored.
  const puzzle = createPuzzle(board, board.givenLine ?? board.line);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const closest = findClosestSolution(puzzle, board);
  if (closest === null) {
    return noSolutionProblem;
  }
  const { clashes } = closest;
  return { correctBoard: removeClashes(board, clashes), clashes };
}

/** Finds every solution that agrees with what the player has right. */
export function solveBoard(board: Board): SolvedBoard | Problem {
  const result = removeMistakes(board);
  if ("problem" in result) {
    return result;
  }
  const { correctBoard } = result;
  const puzzle = createPuzzle(correctBoard, findEnteredLine(correctBoard));
  if ("problem" in puzzle) {
    return puzzle;
  }
  const solutions = findAllSolutions(puzzle)
    .map((solution) => layOutSolution(solution, correctBoard))
    .filter((layout) => layout !== null);
  return { correctBoard, solutions };
}

/** Lists every stage that leads from the stored puzzle to one of its solutions, whatever the player has found. */
export function explainSolvedBoard(
  board: Board,
  solutions: PairLayout[][],
  solutionIndex: number,
): SolutionStage[] {
  const puzzle = createPuzzle(board, findGivenLine(board));
  if ("problem" in puzzle) {
    return [];
  }
  // The player's entries can leave fewer solutions than the puzzle has.
  const allSolutions = findAllSolutions(puzzle).map(
    ({ placements }) => placements,
  );
  return explainSolution(
    createInitialState(puzzle),
    solutions[solutionIndex],
    allSolutions,
    board.showcasedTechnique,
  );
}

export function createPuzzle(
  board: Board,
  line: LineEntry[],
): Puzzle | Problem {
  const grid = board.cells
    .map((cell) => cell.gridNumber)
    .filter((gridNumber) => gridNumber !== null);
  if (grid.length < board.cells.length) {
    return { problem: incompleteGridProblem };
  }
  const puzzle = { grid, line };
  try {
    assertValidPuzzle(puzzle);
  } catch (error) {
    return { problem: (error as Error).message };
  }
  return puzzle;
}
