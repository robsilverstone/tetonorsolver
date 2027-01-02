import { haveSameNumbers, listPairNumbers } from "../../puzzle/puzzle.ts";
import type {
  NumberPair,
  PairPlacement,
  Solution,
} from "../../puzzle/puzzle.ts";
import { calculate, findEnteredLine, findGivenLine } from "../board/board.ts";
import type { Board, BoardCell, CellField, Operation } from "../board/board.ts";

/** A pair, with everywhere that it appears on the board. */
export type PairLayout = PairPlacement & {
  /** Where the smaller and larger numbers go in the line. This leaves out any that are not certain yet. */
  lineIndexes: number[];
};

/** What one grid cell shows: the sum or the product of one of the solution's pairs. */
type Calculation = {
  pair: NumberPair;
  operation: Operation;
};

const calculationFields = [
  "firstOperand",
  "operation",
  "secondOperand",
] as const;

type SolutionCalculation = Calculation & { pairIndex: number };

/** Everything on the board that does not match a solution. */
export type Clashes = {
  /** The small cells that clash, listed separately for each grid cell. */
  fieldsByCell: CellField[][];
  lineIndexes: number[];
};

/**
 * Decides which cells each pair goes in. Repeated grid numbers can swap places, so this looks for an
 * arrangement that agrees with everything on the board, and returns null if there is none.
 */
export function layOutSolution(
  solution: Solution,
  board: Board,
): PairLayout[] | null {
  const calculations = listCalculations(solution);
  const cellIndexes = board.cells.map((_, index) => index);
  const fullestFirst = cellIndexes.sort(
    (first, second) =>
      countFilledFields(board.cells[second]) -
      countFilledFields(board.cells[first]),
  );
  const calculationsByCell = assignCalculations(
    board,
    fullestFirst,
    calculations,
  );
  if (calculationsByCell === null) {
    return null;
  }

  const unusedLineNumbers: (number | null)[] = [...solution.line];
  function takeLineIndex(number: number): number {
    const lineIndex = unusedLineNumbers.indexOf(number);
    unusedLineNumbers[lineIndex] = null;
    return lineIndex;
  }

  return solution.placements.map(({ smaller, larger }, pairIndex) => {
    const findCell = (operation: Operation) =>
      calculationsByCell.findIndex(
        (used) => used.pairIndex === pairIndex && used.operation === operation,
      );
    return {
      smaller,
      larger,
      sumCell: findCell("+"),
      productCell: findCell("×"),
      lineIndexes: [takeLineIndex(smaller), takeLineIndex(larger)],
    };
  });
}

function listCalculations({ placements }: Solution): SolutionCalculation[] {
  return placements.flatMap((pair, pairIndex): SolutionCalculation[] => [
    { pairIndex, pair, operation: "+" },
    { pairIndex, pair, operation: "×" },
  ]);
}

/** Compares the board with a solution, swapping repeated grid numbers wherever that leaves fewer clashes. */
export function findClashes(solution: Solution, board: Board): Clashes {
  const calculations = listCalculations(solution);
  const fieldsByCell: CellField[][] = board.cells.map(() => []);
  const gridNumbers = board.cells.map(({ gridNumber }) => gridNumber);
  for (const gridNumber of new Set(gridNumbers)) {
    // A cell with nothing below its grid number cannot clash.
    const startedIndexes = [...board.cells.keys()].filter(
      (index) =>
        gridNumbers[index] === gridNumber &&
        countFilledFields(board.cells[index]) > 0,
    );
    const fieldsByCopy = findFewestClashingFields(
      startedIndexes.map((index) => board.cells[index]),
      calculations.filter(
        ({ pair, operation }) =>
          calculate(pair.smaller, operation, pair.larger) === gridNumber,
      ),
    );
    startedIndexes.forEach((cellIndex, copyIndex) => {
      fieldsByCell[cellIndex] = fieldsByCopy[copyIndex];
    });
  }
  const lineIndexes = [...board.line.keys()].filter(
    (index) =>
      board.line[index] !== null && board.line[index] !== solution.line[index],
  );
  return { fieldsByCell, lineIndexes };
}

export function countClashes({ fieldsByCell, lineIndexes }: Clashes): number {
  return fieldsByCell.flat().length + lineIndexes.length;
}

/** Tries each way of sharing out the calculations between cells with the same grid number. */
function findFewestClashingFields(
  cells: BoardCell[],
  unusedCalculations: SolutionCalculation[],
): CellField[][] {
  if (cells.length === 0) {
    return [];
  }
  const [cell, ...laterCells] = cells;
  const arrangements = listDifferentCalculations(unusedCalculations).map(
    (calculation) => {
      const remainingCalculations = unusedCalculations.filter(
        (unused) => unused !== calculation,
      );
      return [
        findClashingFields(cell, calculation),
        ...findFewestClashingFields(laterCells, remainingCalculations),
      ];
    },
  );
  return arrangements.reduce((fewest, arrangement) =>
    arrangement.flat().length < fewest.flat().length ? arrangement : fewest,
  );
}

/** Compares a cell with a calculation, whichever way round its numbers match best. */
function findClashingFields(
  cell: BoardCell,
  { pair, operation }: Calculation,
): CellField[] {
  const [clashes, clashesInOtherOrder] = listOperandOrders(pair).map(
    ([firstOperand, secondOperand]) => {
      const expectedEntries = { firstOperand, operation, secondOperand };
      return calculationFields.filter(
        (field) =>
          cell[field] !== null && cell[field] !== expectedEntries[field],
      );
    },
  );
  return clashesInOtherOrder.length < clashes.length
    ? clashesInOtherOrder
    : clashes;
}

export function countFilledFields({
  firstOperand,
  operation,
  secondOperand,
}: BoardCell): number {
  return [firstOperand, operation, secondOperand].filter(
    (entry) => entry !== null,
  ).length;
}

/** Gives each cell a calculation, going back to try another whenever a later cell is left without one. */
function assignCalculations(
  board: Board,
  cellIndexes: number[],
  unusedCalculations: SolutionCalculation[],
): SolutionCalculation[] | null {
  if (cellIndexes.length === 0) {
    return [];
  }
  const [cellIndex, ...laterCellIndexes] = cellIndexes;
  const suitableCalculations = listDifferentCalculations(
    unusedCalculations,
  ).filter((calculation) =>
    canShowCalculation(board.cells[cellIndex], calculation),
  );
  for (const calculation of suitableCalculations) {
    const remainingCalculations = unusedCalculations.filter(
      (unused) => unused !== calculation,
    );
    const laterAssignments = assignCalculations(
      board,
      laterCellIndexes,
      remainingCalculations,
    );
    if (laterAssignments !== null) {
      laterAssignments[cellIndex] = calculation;
      return laterAssignments;
    }
  }
  return null;
}

/** The same pair can be used twice. Trying one of them is enough, because the other would do the same. */
function listDifferentCalculations(
  calculations: SolutionCalculation[],
): SolutionCalculation[] {
  return calculations.filter((calculation, index) => {
    const firstIndex = calculations.findIndex(
      ({ pair, operation }) =>
        operation === calculation.operation &&
        haveSameNumbers(pair, calculation.pair),
    );
    return firstIndex === index;
  });
}

/** Checks that the calculation makes the grid number and agrees with anything already below it. */
export function canShowCalculation(
  cell: BoardCell,
  { pair, operation }: Calculation,
): boolean {
  const operationAgrees =
    cell.operation === null || cell.operation === operation;
  const numberAgrees =
    cell.gridNumber === calculate(pair.smaller, operation, pair.larger);
  return operationAgrees && numberAgrees && orderOperands(cell, pair) !== null;
}

/** Puts the pair in the order that agrees with the cell, or returns null if neither order does. */
function orderOperands(
  cell: BoardCell,
  pair: NumberPair,
): [number, number] | null {
  const agreeingOrder = listOperandOrders(pair).find(
    ([first, second]) =>
      (cell.firstOperand === null || cell.firstOperand === first) &&
      (cell.secondOperand === null || cell.secondOperand === second),
  );
  return agreeingOrder ?? null;
}

function listOperandOrders({
  smaller,
  larger,
}: NumberPair): [number, number][] {
  return [
    [smaller, larger],
    [larger, smaller],
  ];
}

/** Finds where the chosen solution puts the pairs that are in place part-way through solving. */
export function layOutStage(
  placedPairs: NumberPair[],
  solution: PairLayout[],
): PairLayout[] {
  const unusedPairs = [...solution];
  return placedPairs.map((placedPair) => {
    const index = unusedPairs.findIndex((unusedPair) =>
      haveSameNumbers(unusedPair, placedPair),
    );
    return unusedPairs.splice(index, 1)[0];
  });
}

/**
 * Finds where the pairs' numbers are in the board's line, leaving out any that are not there. Where the line repeats a number,
 * the puzzle's own copies are used before the player's.
 */
export function addLineIndexes(
  placements: PairPlacement[],
  board: Board,
): PairLayout[] {
  const unusedLineNumbers = [...board.line];
  const unusedGivenNumbers = findGivenLine(board);
  function takeLineIndexes(numbers: number[]): number[] {
    return numbers.flatMap((number) => {
      const givenLineIndex = unusedGivenNumbers.indexOf(number);
      const lineIndex =
        givenLineIndex === -1
          ? unusedLineNumbers.indexOf(number)
          : givenLineIndex;
      if (lineIndex === -1) {
        return [];
      }
      unusedLineNumbers[lineIndex] = null;
      unusedGivenNumbers[lineIndex] = null;
      return [lineIndex];
    });
  }
  return placements.map((placement) => ({
    ...placement,
    lineIndexes: takeLineIndexes(listPairNumbers([placement])),
  }));
}

/** Shows these pairs on the board. This keeps what the player filled in, but not line numbers left from other pairs. */
export function addPairsToBoard(board: Board, pairs: PairLayout[]): Board {
  const cells = [...board.cells];
  const line = [...board.line];
  const enteredLine = findEnteredLine(board);
  const deducedLineIndexes = [...board.deducedLineIndexes];
  for (const pair of pairs) {
    cells[pair.sumCell] = addPairToCell(cells[pair.sumCell], pair, "+");
    cells[pair.productCell] = addPairToCell(cells[pair.productCell], pair, "×");
    pair.lineIndexes.forEach((lineIndex, position) => {
      if (enteredLine[lineIndex] === null) {
        line[lineIndex] = position === 0 ? pair.smaller : pair.larger;
        deducedLineIndexes.push(lineIndex);
      }
    });
  }
  return { ...board, cells, line, deducedLineIndexes };
}

function addPairToCell(
  cell: BoardCell,
  pair: NumberPair,
  operation: Operation,
): BoardCell {
  const [firstOperand, secondOperand] = orderOperands(cell, pair) ?? [
    pair.smaller,
    pair.larger,
  ];
  return { ...cell, firstOperand, operation, secondOperand };
}
