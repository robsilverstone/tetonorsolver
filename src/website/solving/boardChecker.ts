import { generateSolutions } from "../../puzzle/bruteForceSolver.ts";
import type { Puzzle, Solution } from "../../puzzle/puzzle.ts";
import { findGivenLine } from "../board/board.ts";
import type { Board, NumberPlace } from "../board/board.ts";
import { createPuzzle, noSolutionProblem } from "./boardSolver.ts";
import type { Problem } from "./boardSolver.ts";
import {
  addPairsToBoard,
  countClashes,
  findClashes,
  layOutSolution,
} from "./solutionLayout.ts";
import type { Clashes } from "./solutionLayout.ts";

export type CheckedBoard = {
  clashes: Clashes;
  /** The whole board filled in, or null until the player has found every small number. */
  finishedBoard: Board | null;
};

/** Finds what clashes with the solution that is closest to what the player has filled in. */
export function checkBoard(board: Board): CheckedBoard | Problem {
  // Until the puzzle is stored, the whole line is part of the puzzle.
  const isStored = board.givenLine !== null;
  const puzzle = createPuzzle(
    board,
    isStored ? findGivenLine(board) : board.line,
  );
  if ("problem" in puzzle) {
    return puzzle;
  }
  const closest = findClosestSolution(puzzle, board);
  if (closest === null) {
    return noSolutionProblem;
  }
  const { solution, clashes } = closest;
  const isAllCorrect = countClashes(clashes) === 0;
  return {
    clashes,
    finishedBoard: isAllCorrect ? finishBoard(board, solution) : null,
  };
}

/** Finds the number that belongs in one place, going by the solution that is closest to what the player has filled in. */
export function findCorrectNumber(
  board: Board,
  place: NumberPlace,
): number | Problem {
  // The player may have changed the puzzle's own line numbers, so this goes back to the ones that were stored.
  const puzzle = createPuzzle(board, board.givenLine ?? board.line);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const closest = findClosestSolution(puzzle, board);
  if (closest === null) {
    return noSolutionProblem;
  }
  const { solution, clashes } = closest;
  if ("lineIndex" in place) {
    return solution.line[place.lineIndex];
  }
  const boardWithoutClashes = removeClashingFields(board, clashes);
  const layout = layOutSolution(solution, boardWithoutClashes)!;
  const { cells } = addPairsToBoard(boardWithoutClashes, layout);
  return cells[place.cellIndex][place.field]!;
}

function removeClashingFields(board: Board, { fieldsByCell }: Clashes): Board {
  const cells = board.cells.map((cell, cellIndex) => {
    const blankFields = fieldsByCell[cellIndex].map((field) => [field, null]);
    return { ...cell, ...Object.fromEntries(blankFields) };
  });
  return { ...board, cells };
}

/** Finds the solution that clashes least with the board, or null if the puzzle has no solution. */
function findClosestSolution(
  puzzle: Puzzle,
  board: Board,
): { solution: Solution; clashes: Clashes } | null {
  let closest: { solution: Solution; clashes: Clashes } | null = null;
  for (const solution of generateSolutions(puzzle)) {
    const clashes = findClashes(solution, board);
    if (
      closest === null ||
      countClashes(clashes) < countClashes(closest.clashes)
    ) {
      closest = { solution, clashes };
    }
    if (countClashes(clashes) === 0) {
      break;
    }
  }
  return closest;
}

/** Fills in any signs and line numbers that are missing, but only if every small number is there. */
function finishBoard(board: Board, solution: Solution): Board | null {
  const hasEverySmallNumber = board.cells.every(
    ({ firstOperand, secondOperand }) =>
      firstOperand !== null && secondOperand !== null,
  );
  const layout = hasEverySmallNumber ? layOutSolution(solution, board) : null;
  return layout === null ? null : addPairsToBoard(board, layout);
}
