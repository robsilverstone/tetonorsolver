import {
  comparePairs,
  findCandidatePlacements,
  findDifferentPairs,
  findLineSlots,
  haveSameNumbers,
  includesPair,
  listPairNumbers,
  numbersFitLine,
  usesGridNumber,
  visiblyLackRoom,
} from "../puzzle/puzzle.ts";
import type {
  LineEntry,
  LineSlot,
  NumberPair,
  PairPlacement,
  Puzzle,
} from "../puzzle/puzzle.ts";

/** Everything known part-way through solving a puzzle. */
export type SolverState = {
  puzzle: Puzzle;
  /** The puzzle's line, with anything that the player has added to it. */
  line: LineEntry[];
  slots: LineSlot[];
  /** Pairs that are certain. */
  placed: PairPlacement[];
  /** Grid cells that no certain pair uses yet. */
  unsolvedCells: number[];
  /** Pairs that are still possible for the unsolved grid cells. Only pairs with room in the puzzle's line are included. */
  candidates: PairPlacement[];
};

/**
 * Cells and candidates are in order of their numbers, not of their places in the grid. When two steps are equally easy, the
 * first one found is used, so this makes sure that the order of the grid cannot change how a puzzle is solved.
 */
export function createInitialState(
  puzzle: Puzzle,
  line: LineEntry[] = puzzle.line,
): SolverState {
  return {
    puzzle,
    line,
    slots: findLineSlots(line),
    placed: [],
    unsolvedCells: puzzle.grid
      .map((_, cell) => cell)
      .sort((first, second) => puzzle.grid[first] - puzzle.grid[second]),
    candidates: findCandidatePlacements(puzzle).sort(comparePairs),
  };
}

export function placePair(
  state: SolverState,
  placement: PairPlacement,
): SolverState {
  return {
    ...state,
    placed: [...state.placed, placement],
    unsolvedCells: state.unsolvedCells.filter(
      (cell) => !usesCell(placement, cell),
    ),
    candidates: state.candidates.filter(
      (candidate) => !shareCell(candidate, placement),
    ),
  };
}

/** Places several pairs, or returns null if they cannot all be used together. */
export function tryPlacingPairs(
  state: SolverState,
  pairs: NumberPair[],
): SolverState | null {
  let nextState = state;
  for (const pair of pairs) {
    const placement = nextState.candidates.find((candidate) =>
      haveSameNumbers(candidate, pair),
    );
    if (placement === undefined) {
      return null;
    }
    nextState = placePairAndUpdateLine(nextState, placement);
  }
  return nextState;
}

/**
 * Rules out pairs. Copies of a grid number are interchangeable, so a pair that is impossible for one
 * copy is impossible for them all.
 */
export function eliminateCandidates(
  state: SolverState,
  eliminated: NumberPair[],
): SolverState {
  return {
    ...state,
    candidates: state.candidates.filter(
      (candidate) => !includesPair(eliminated, candidate),
    ),
  };
}

export function findCandidatesWithoutRoom(state: SolverState): PairPlacement[] {
  const placedNumbers = listPairNumbers(state.placed);
  return state.candidates.filter(
    ({ smaller, larger }) =>
      !numbersFitLine(state.slots, [...placedNumbers, smaller, larger]),
  );
}

/** Finds the candidates that a person could see have no room, without weighing up several gaps at once. */
function findCandidatesVisiblyWithoutRoom(state: SolverState): PairPlacement[] {
  const placedNumbers = listPairNumbers(state.placed);
  // Checking for any lack of room first is much quicker, and most candidates do have room.
  return findCandidatesWithoutRoom(state).filter(({ smaller, larger }) =>
    visiblyLackRoom(state.line, [...placedNumbers, smaller, larger]),
  );
}

/** Drops the candidates that plainly have no room left in the line. */
export function updateLine(state: SolverState): SolverState {
  return eliminateCandidates(state, findCandidatesVisiblyWithoutRoom(state));
}

export function placePairAndUpdateLine(
  state: SolverState,
  placement: PairPlacement,
): SolverState {
  return updateLine(placePair(state, placement));
}

/** Checks whether these pairs can join the pairs already placed in the line. */
export function pairsFitLine(state: SolverState, pairs: NumberPair[]): boolean {
  return numbersFitLine(
    state.slots,
    listPairNumbers([...state.placed, ...pairs]),
  );
}

export function findOptionsForCell(
  state: SolverState,
  cell: number,
): PairPlacement[] {
  return state.candidates.filter((candidate) => usesCell(candidate, cell));
}

/** Finds every cell that this cell could be paired with. */
export function findPartnerCells(state: SolverState, cell: number): number[] {
  const partnerCells = findOptionsForCell(state, cell).map((option) =>
    findOtherCell(option, cell),
  );
  return [...new Set(partnerCells)];
}

/** Finds the unsolved cells that can only be sums. */
export function findCellsThatMustBeSums(state: SolverState): number[] {
  const possibleProductCells = new Set(
    state.candidates.map((candidate) => candidate.productCell),
  );
  return state.unsolvedCells.filter((cell) => !possibleProductCells.has(cell));
}

/** Finds the unsolved cells that can only be products. */
export function findCellsThatMustBeProducts(state: SolverState): number[] {
  const possibleSumCells = new Set(
    state.candidates.map((candidate) => candidate.sumCell),
  );
  return state.unsolvedCells.filter((cell) => !possibleSumCells.has(cell));
}

/** Lists each different grid number that still has an unsolved cell. */
export function findUnsolvedGridNumbers(state: SolverState): number[] {
  const unsolvedGridNumbers = state.unsolvedCells.map(
    (cell) => state.puzzle.grid[cell],
  );
  return [...new Set(unsolvedGridNumbers)];
}

export function countUnsolvedCopies(
  state: SolverState,
  gridNumber: number,
): number {
  return state.unsolvedCells.filter(
    (cell) => state.puzzle.grid[cell] === gridNumber,
  ).length;
}

export function findOptionsForGridNumber(
  state: SolverState,
  gridNumber: number,
): PairPlacement[] {
  return findDifferentPairs(
    state.candidates.filter((candidate) =>
      usesGridNumber(candidate, gridNumber),
    ),
  );
}

/** Counts how many copies of a grid number could be solved if each option were used as often as possible. */
export function countSolvableCopies(
  state: SolverState,
  options: NumberPair[],
): number {
  let solvableCopyCount = 0;
  for (const option of options) {
    solvableCopyCount += countCopiesSolvableWithPair(state, option);
  }
  return solvableCopyCount;
}

function countCopiesSolvableWithPair(
  state: SolverState,
  { smaller, larger }: NumberPair,
): number {
  const sum = smaller + larger;
  const product = smaller * larger;
  const sumCopyCount = countUnsolvedCopies(state, sum);
  if (sum === product) {
    // This is 2 and 2. It uses two copies of 4 at once, so an odd copy would be left over.
    const leftoverCopyCount = sumCopyCount % 2;
    return sumCopyCount - leftoverCopyCount;
  }
  return Math.min(sumCopyCount, countUnsolvedCopies(state, product));
}

export function usesCell(placement: PairPlacement, cell: number): boolean {
  return placement.sumCell === cell || placement.productCell === cell;
}

export function shareCell(
  first: PairPlacement,
  second: PairPlacement,
): boolean {
  return usesCell(first, second.sumCell) || usesCell(first, second.productCell);
}

export function findOtherCell(
  { sumCell, productCell }: PairPlacement,
  cell: number,
): number {
  return sumCell === cell ? productCell : sumCell;
}
