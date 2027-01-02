import {
  findDifferentPairs,
  findPlacementsInGrid,
  haveSameNumbers,
  includesPair,
  listPairNumbers,
  usesGridNumber,
} from "../../puzzle/puzzle.ts";
import type { NumberPair, PairPlacement } from "../../puzzle/puzzle.ts";
import {
  calculate,
  findEnteredLine,
  findGivenLine,
  isComplete,
} from "./board.ts";
import type { Board, BoardCell, Operation } from "./board.ts";
import {
  fillCertainBlanks,
  findMissingNumbers,
  hasRoomFor,
} from "./lineDeduction.ts";
import {
  addLineIndexes,
  addPairsToBoard,
  canShowCalculation,
  countFilledFields,
} from "../solving/solutionLayout.ts";
import type { PairLayout } from "../solving/solutionLayout.ts";

export type ChoiceState = "paired" | "unpaired" | "disabled";

/** One way to pair up a grid number, shown as the grid number it would be paired with. */
export type PairChoice = {
  pair: NumberPair;
  partnerNumber: number;
  partnerOperation: Operation;
  state: ChoiceState;
};

export type PairChoiceRow = {
  cellIndex: number;
  gridNumber: number;
  choices: PairChoice[];
};

/**
 * Lists everything each grid number could pair with, leaving out pairs that have no room in the puzzle's own line.
 * What the player fills in could be wrong, so pairs that clash with it are still listed but disabled. So are any
 * that solving has ruled out.
 */
export function listPairChoices(
  board: Board,
  ruledOutPairs: NumberPair[] = [],
): PairChoiceRow[] {
  const gridNumbers = board.cells
    .map((cell) => cell.gridNumber)
    .filter((gridNumber) => gridNumber !== null);
  const givenLine = findGivenLine(board);
  const placements = findPlacedPairs(board);
  // A pair that is already on the board is always listed, so that it can be unpaired.
  const possiblePairs = findDifferentPairs<NumberPair>(
    findPlacementsInGrid(gridNumbers),
  ).filter(
    (pair) =>
      hasRoomFor(givenLine, listPairNumbers([pair])) ||
      includesPair(placements, pair),
  );

  return board.cells.flatMap(({ gridNumber }, cellIndex) => {
    if (gridNumber === null) {
      return [];
    }
    const choices = possiblePairs
      .filter((pair) => usesGridNumber(pair, gridNumber))
      .map((pair): PairChoice => {
        const partnerOperation = findPartnerOperation(pair, gridNumber);
        return {
          pair,
          partnerNumber: calculate(pair.smaller, partnerOperation, pair.larger),
          partnerOperation,
          state: findChoiceState(
            board,
            placements,
            ruledOutPairs,
            cellIndex,
            pair,
          ),
        };
      });
    return [{ cellIndex, gridNumber, choices }];
  });
}

/** Finds where each pair on the board is, including any of its numbers that are already in the line. */
export function layOutPlacedPairs(board: Board): PairLayout[] {
  return addLineIndexes(findPlacedPairs(board), board);
}

/** Lists the small numbers in the grid that are not in the line yet, whether or not they could go there. */
export function listNumbersToPlace(board: Board): number[] {
  return findMissingNumbers(board.line, listSmallNumbers(board));
}

/** Finds the places in the line where the grid uses the puzzle's own number, whether or not it is right to. */
export function findUsedGivenIndexes(board: Board): number[] {
  const unusedGivenNumbers = findGivenLine(board);
  return listSmallNumbers(board).flatMap((number) => {
    const lineIndex = unusedGivenNumbers.indexOf(number);
    if (lineIndex === -1) {
      return [];
    }
    unusedGivenNumbers[lineIndex] = null;
    return [lineIndex];
  });
}

/** Lists what is in the small cells. A pair's two cells share the same two numbers, so those only count once. */
function listSmallNumbers(board: Board): number[] {
  const placements = findPlacedPairs(board);
  const numbersWithoutPairs = board.cells
    .filter(
      (_, cellIndex) =>
        findPlacementUsingCell(placements, cellIndex) === undefined,
    )
    .flatMap(({ firstOperand, secondOperand }) => [firstOperand, secondOperand])
    .filter((number) => number !== null);
  return [...listPairNumbers(placements), ...numbersWithoutPairs];
}

/** Checks whether every cell is filled in correctly. */
export function isFinished(board: Board): boolean {
  const pairs = layOutPlacedPairs(board);
  const givenLine = findGivenLine(board);
  return (
    board.cells.every(isComplete) &&
    pairs.length === board.cells.length / 2 &&
    pairs.every(({ lineIndexes }) => lineIndexes.length === 2) &&
    givenLine.every((entry, index) => entry === board.givenLine?.[index])
  );
}

/** Writes the pair into its two grid cells, and into the line where it is certain. */
export function selectPair(
  board: Board,
  cellIndex: number,
  pair: NumberPair,
): Board {
  const placement = findFreePlacement(
    board,
    findPlacedPairs(board),
    cellIndex,
    pair,
  );
  if (placement === null) {
    return board;
  }
  return refillLine(
    addPairsToBoard(board, [{ ...placement, lineIndexes: [] }]),
  );
}

/** Clears the small cells of both grid numbers, and any line numbers that were only there because of them. */
export function unpairCell(board: Board, cellIndex: number): Board {
  const placement = findPlacementUsingCell(findPlacedPairs(board), cellIndex);
  if (placement === undefined) {
    return board;
  }
  const cells = board.cells.map((cell, index) =>
    index === placement.sumCell || index === placement.productCell
      ? clearCalculation(cell)
      : cell,
  );
  return removeUncertainLineNumbers({ ...board, cells });
}

/** Takes out line numbers that were worked out from pairs that have since gone. This never fills in a blank. */
function removeUncertainLineNumbers(board: Board): Board {
  const refilledBoard = refillLine(board);
  const line = refilledBoard.line.map((entry, index) =>
    board.line[index] === null ? null : entry,
  );
  const deducedLineIndexes = refilledBoard.deducedLineIndexes.filter(
    (index) => line[index] !== null,
  );
  return { ...refilledBoard, line, deducedLineIndexes };
}

function clearCalculation(cell: BoardCell): BoardCell {
  return {
    ...cell,
    firstOperand: null,
    operation: null,
    secondOperand: null,
    deducedFields: [],
  };
}

/** Works out again which line numbers are certain, going by the pairs now on the board. */
function refillLine(board: Board): Board {
  const enteredLine = findEnteredLine(board);
  const pairNumbers = listPairNumbers(findPlacedPairs(board));
  if (!hasRoomFor(enteredLine, pairNumbers)) {
    // This is often only because a number is half typed, so nothing changes until the line makes sense again.
    return board;
  }
  const line = fillCertainBlanks(enteredLine, pairNumbers);
  const lineIndexes = line.map((_, index) => index);
  const deducedLineIndexes = lineIndexes.filter(
    (index) => enteredLine[index] === null && line[index] !== null,
  );
  return { ...board, line, deducedLineIndexes };
}

/** Finds the pairs on the board. Filling in either of a pair's two cells is enough to decide it. */
function findPlacedPairs(board: Board): PairPlacement[] {
  const placements: PairPlacement[] = [];
  board.cells.forEach((cell, cellIndex) => {
    const isPlaced =
      findPlacementUsingCell(placements, cellIndex) !== undefined;
    if (isPlaced || !isComplete(cell)) {
      return;
    }
    const { firstOperand, secondOperand } = cell;
    const pair = {
      smaller: Math.min(firstOperand, secondOperand),
      larger: Math.max(firstOperand, secondOperand),
    };
    const placement = findFreePlacement(board, placements, cellIndex, pair);
    if (placement !== null) {
      placements.push(placement);
    }
  });
  return placements;
}

function findChoiceState(
  board: Board,
  placements: PairPlacement[],
  ruledOutPairs: NumberPair[],
  cellIndex: number,
  pair: NumberPair,
): ChoiceState {
  const currentPlacement = findPlacementUsingCell(placements, cellIndex);
  if (currentPlacement !== undefined) {
    return haveSameNumbers(currentPlacement, pair) ? "paired" : "disabled";
  }
  const hasFreePartner =
    findFreePlacement(board, placements, cellIndex, pair) !== null;
  const fitsLine = hasRoomFor(
    findEnteredLine(board),
    listPairNumbers([...placements, pair]),
  );
  return hasFreePartner && fitsLine && !includesPair(ruledOutPairs, pair)
    ? "unpaired"
    : "disabled";
}

/** Finds a partner for the cell that is not already paired, or null if the pair does not agree with the board. */
function findFreePlacement(
  board: Board,
  placements: PairPlacement[],
  cellIndex: number,
  pair: NumberPair,
): PairPlacement | null {
  const cell = board.cells[cellIndex];
  const operation = cell.operation ?? findOperation(pair, cell.gridNumber);
  const partnerOperation = findOtherOperation(operation);
  if (!canShowCalculation(cell, { pair, operation })) {
    return null;
  }
  const cellIndexes = board.cells.map((_, index) => index);
  const possiblePartners = cellIndexes.filter(
    (index) =>
      index !== cellIndex &&
      findPlacementUsingCell(placements, index) === undefined &&
      canShowCalculation(board.cells[index], {
        pair,
        operation: partnerOperation,
      }),
  );
  if (possiblePartners.length === 0) {
    return null;
  }
  // Where the partner's number is repeated, this uses the copy that the player has already started on.
  const partnerCell = possiblePartners.reduce((fullest, index) =>
    countFilledFields(board.cells[index]) >
    countFilledFields(board.cells[fullest])
      ? index
      : fullest,
  );
  return operation === "+"
    ? { ...pair, sumCell: cellIndex, productCell: partnerCell }
    : { ...pair, sumCell: partnerCell, productCell: cellIndex };
}

function findPlacementUsingCell(
  placements: PairPlacement[],
  cellIndex: number,
): PairPlacement | undefined {
  return placements.find(
    ({ sumCell, productCell }) =>
      sumCell === cellIndex || productCell === cellIndex,
  );
}

/** Finds how the pair makes the other grid number, once this one is accounted for. */
export function findPartnerOperation(
  pair: NumberPair,
  gridNumber: number,
): Operation {
  return findOtherOperation(findOperation(pair, gridNumber));
}

function findOperation(
  { smaller, larger }: NumberPair,
  gridNumber: number | null,
): Operation {
  return smaller + larger === gridNumber ? "+" : "×";
}

function findOtherOperation(operation: Operation): Operation {
  return operation === "+" ? "×" : "+";
}
