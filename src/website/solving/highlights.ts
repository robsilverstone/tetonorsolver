import type { NumberPair } from "../../puzzle/puzzle.ts";
import { isComplete } from "../board/board.ts";
import type { Board } from "../board/board.ts";
import type { HintPart } from "./hintWriter.ts";
import type { PairLayout } from "./solutionLayout.ts";

export type Highlights = {
  /** Cells in the grid and the line. */
  cellIndexes: number[];
  lineIndexes: number[];
  /** Pairs in the table. */
  pairs: NumberPair[];
  ruledOutPairs: NumberPair[];
};

export const noHighlights: Highlights = {
  cellIndexes: [],
  lineIndexes: [],
  pairs: [],
  ruledOutPairs: [],
};

export function highlightPairs(
  pairs: PairLayout[],
  ruledOutPairs: NumberPair[] = [],
): Highlights {
  return {
    cellIndexes: pairs.flatMap(({ sumCell, productCell }) => [
      sumCell,
      productCell,
    ]),
    lineIndexes: pairs.flatMap(({ lineIndexes }) => lineIndexes),
    pairs,
    ruledOutPairs,
  };
}

/** Highlights every unfinished copy of a grid number, since copies are interchangeable. */
export function highlightHint(
  { gridNumber, lineIndexes }: HintPart,
  board: Board,
): Highlights {
  const cellIndexes = board.cells.map((_, index) => index);
  return {
    cellIndexes: cellIndexes.filter((index) => {
      const cell = board.cells[index];
      return (
        gridNumber !== null &&
        cell.gridNumber === gridNumber &&
        !isComplete(cell)
      );
    }),
    lineIndexes,
    pairs: [],
    ruledOutPairs: [],
  };
}
