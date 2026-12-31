import {
  findAllSolutions,
  generateSolutions,
} from "../../puzzle/bruteForceSolver.ts";
import { assertValidPuzzle } from "../../puzzle/puzzle.ts";
import type { LineEntry, Puzzle } from "../../puzzle/puzzle.ts";
import { createInitialState } from "../../logic/solverState.ts";
import {
  calculate,
  findEnteredLine,
  findGivenLine,
  incompleteGridProblem,
  isComplete,
} from "../board/board.ts";
import type { Board } from "../board/board.ts";
import { layOutSolution } from "./solutionLayout.ts";
import type { PairLayout } from "./solutionLayout.ts";
import { explainSolution } from "./solutionPath.ts";
import type { SolutionStage } from "./solutionPath.ts";

/** Something the player needs to know or put right first. */
export type Problem = { problem: string };

/** A stored puzzle always has a solution, so if none is left then the player has made a mistake since. */
export const mistakeProblem: Problem = {
  problem: "Something you have filled in does not lead to a solution.",
};

export const noSolutionProblem: Problem = {
  problem:
    "This puzzle has no solution. Check the numbers in the grid " +
    "and the bottom strip.",
};

export type SolvedBoard = {
  solutions: PairLayout[][];
};

/** Checks a puzzle before it is stored. Returns null if there is nothing wrong with it. */
export function findProblemWithPuzzle(board: Board): Problem | null {
  const puzzle = createPuzzleFromBoard(board);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const isSolvable = !generateSolutions(puzzle).next().done;
  return isSolvable ? null : noSolutionProblem;
}

/** Finds every solution that agrees with what the player has filled in. */
export function solveBoard(board: Board): SolvedBoard | Problem {
  const puzzle = createPuzzleFromBoard(board);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const solutions = findAllSolutions(puzzle)
    .map((solution) => layOutSolution(solution, board))
    .filter((layout) => layout !== null);
  return solutions.length === 0 ? mistakeProblem : { solutions };
}

/** Lists every stage that leads from the stored puzzle to one of its solutions, whatever the player has found. */
export function explainSolvedBoard(
  board: Board,
  solutions: PairLayout[][],
  solutionIndex: number,
): SolutionStage[] {
  const puzzle = createPuzzleFromBoard(board, findGivenLine(board));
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

/** Creates the puzzle, unless one of the player's calculations is wrong. */
export function createPuzzleFromBoard(
  board: Board,
  line: LineEntry[] = findEnteredLine(board),
): Puzzle | Problem {
  const completeCells = board.cells.filter(isComplete);
  const wrongCell = completeCells.find(
    ({ gridNumber, firstOperand, operation, secondOperand }) =>
      calculate(firstOperand, operation, secondOperand) !== gridNumber,
  );
  if (wrongCell !== undefined) {
    const { gridNumber, firstOperand, operation, secondOperand } = wrongCell;
    return {
      problem:
        `${firstOperand} ${operation} ${secondOperand} does not make ` +
        `${gridNumber}.`,
    };
  }
  return createPuzzle(board, line);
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
