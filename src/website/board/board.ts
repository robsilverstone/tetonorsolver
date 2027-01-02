import { CELL_COUNT } from "../../puzzle/puzzle.ts";
import type { LineEntry, Puzzle } from "../../puzzle/puzzle.ts";

export type Operation = "+" | "×";

/** A grid number, and the three small cells below it that show how it is made. */
export type CellEntries = {
  gridNumber: number;
  firstOperand: number;
  operation: Operation;
  secondOperand: number;
};

export type CellField = keyof CellEntries;

export type OperandField = "firstOperand" | "secondOperand";

/** A place that holds a number for the player to find: a small cell in the grid, or a place in the line. */
export type NumberPlace =
  { cellIndex: number; field: OperandField } | { lineIndex: number };

/** Anything not filled in yet is null. */
export type BoardCell = { [Field in CellField]: CellEntries[Field] | null } & {
  /** Fields that were worked out from the others, so they change when the others do. */
  deducedFields: CellField[];
};

export type Board = {
  cells: BoardCell[];
  line: LineEntry[];
  /** The puzzle's own line, or null until the player has stored their puzzle. */
  givenLine: LineEntry[] | null;
  /** Line numbers that were worked out from the pairs, so they change when the pairs do. */
  deducedLineIndexes: number[];
  /** How difficult the puzzle is, if the site made it. */
  difficultyName?: string;
  /** Whether the player has pressed Solve puzzle, which leaves nothing to check or to give a hint about. */
  wasSolvedBySite?: boolean;
  /** A technique to use wherever possible, to review it while developing the site. */
  showcasedTechnique?: string;
};

export const incompleteGridProblem =
  `Fill in all ${CELL_COUNT} large numbers in the ` + "grid first.";

export const cellFields: CellField[] = [
  "gridNumber",
  "firstOperand",
  "operation",
  "secondOperand",
];

export function createEmptyBoard(): Board {
  return {
    cells: Array.from({ length: CELL_COUNT }, () => createCell(null)),
    line: Array(CELL_COUNT).fill(null),
    givenLine: null,
    deducedLineIndexes: [],
  };
}

export function createBoardFromPuzzle({ grid, line }: Puzzle): Board {
  return {
    cells: grid.map(createCell),
    line,
    givenLine: line,
    deducedLineIndexes: [],
  };
}

/** Goes back to the puzzle as it was given. */
export function clearEntries(board: Board): Board {
  return {
    ...board,
    cells: board.cells.map(({ gridNumber }) => createCell(gridNumber)),
    line: board.givenLine ?? board.line,
    deducedLineIndexes: [],
    wasSolvedBySite: false,
  };
}

function createCell(gridNumber: number | null): BoardCell {
  return {
    gridNumber,
    firstOperand: null,
    operation: null,
    secondOperand: null,
    deducedFields: [],
  };
}

export function calculate(
  firstOperand: number,
  operation: Operation,
  secondOperand: number,
): number {
  return operation === "+"
    ? firstOperand + secondOperand
    : firstOperand * secondOperand;
}

export function isComplete(cell: BoardCell): cell is BoardCell & CellEntries {
  return cellFields.every((field) => cell[field] !== null);
}

/** Leaves out the line numbers that were worked out from pairs. */
export function findEnteredLine({
  line,
  deducedLineIndexes,
}: Board): LineEntry[] {
  return line.map((entry, index) =>
    deducedLineIndexes.includes(index) ? null : entry,
  );
}

/** Finds the puzzle's own line numbers, without any that the player has since changed. */
export function findGivenLine({ line, givenLine }: Board): LineEntry[] {
  return line.map((entry, index) =>
    entry === givenLine?.[index] ? entry : null,
  );
}

/** Checks whether everything on the earlier board is still there. More may have been added since. */
export function isStillOnBoard(earlierBoard: Board, board: Board): boolean {
  const cellsRemain = earlierBoard.cells.every((earlierCell, index) =>
    cellFields.every(
      (field) =>
        earlierCell[field] === null ||
        // The other board could be for a quick puzzle, which has fewer cells.
        earlierCell[field] === board.cells[index]?.[field],
    ),
  );
  const lineRemains = earlierBoard.line.every(
    (entry, index) => entry === null || entry === board.line[index],
  );
  return cellsRemain && lineRemains;
}
