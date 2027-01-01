import { generateSolutions } from "../../puzzle/bruteForceSolver.ts";
import type { Puzzle, Solution } from "../../puzzle/puzzle.ts";
import type { Board } from "../board/board.ts";
import { countClashes, findClashes } from "./solutionLayout.ts";
import type { Clashes } from "./solutionLayout.ts";

/** Finds the solution that clashes least with the board, or null if the puzzle has no solution. */
export function findClosestSolution(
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

/** Takes out everything that clashes. Line numbers that belong to the puzzle itself go back to what they were. */
export function removeClashes(
  board: Board,
  { fieldsByCell, lineIndexes }: Clashes,
): Board {
  const cells = board.cells.map((cell, cellIndex) => {
    const clashingFields = fieldsByCell[cellIndex];
    const blankFields = clashingFields.map((field) => [field, null]);
    return {
      ...cell,
      ...Object.fromEntries(blankFields),
      deducedFields: cell.deducedFields.filter(
        (field) => !clashingFields.includes(field),
      ),
    };
  });
  const line = board.line.map((entry, lineIndex) =>
    lineIndexes.includes(lineIndex)
      ? (board.givenLine?.[lineIndex] ?? null)
      : entry,
  );
  const deducedLineIndexes = board.deducedLineIndexes.filter(
    (lineIndex) => !lineIndexes.includes(lineIndex),
  );
  return { ...board, cells, line, deducedLineIndexes };
}
