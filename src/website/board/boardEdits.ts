import { isInRange } from "../../puzzle/puzzle.ts";
import type { Board, BoardCell, NumberPlace } from "./board.ts";
import { typeInCell } from "./cellDeduction.ts";
import { findRangeBetweenNeighbours } from "./lineDeduction.ts";

export function changeCell(
  board: Board,
  cellIndex: number,
  change: (cell: BoardCell) => BoardCell,
): Board {
  const cells = board.cells.map((cell, index) =>
    index === cellIndex ? change(cell) : cell,
  );
  return { ...board, cells };
}

export function changeLine(
  board: Board,
  lineIndex: number,
  value: number | null,
): Board {
  const line = board.line.map((entry, index) =>
    index === lineIndex ? value : entry,
  );
  const deducedLineIndexes = board.deducedLineIndexes.filter(
    (index) => index !== lineIndex,
  );
  return { ...board, line, deducedLineIndexes };
}

export function findNumber(board: Board, place: NumberPlace): number | null {
  return "lineIndex" in place
    ? board.line[place.lineIndex]
    : board.cells[place.cellIndex][place.field];
}

export function fillInNumber(
  board: Board,
  place: NumberPlace,
  number: number,
): Board {
  return "lineIndex" in place
    ? changeLine(board, place.lineIndex, number)
    : changeCell(board, place.cellIndex, (cell) =>
        typeInCell(cell, place.field, number),
      );
}

export function fitsBetweenNeighbours(
  board: Board,
  lineIndex: number,
  value: number,
): boolean {
  return isInRange(value, findRangeBetweenNeighbours(board.line, lineIndex));
}
