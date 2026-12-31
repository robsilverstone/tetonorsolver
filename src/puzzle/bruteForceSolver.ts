import {
  assertValidPuzzle,
  createSolution,
  findCandidatePlacements,
  findDifferentPairs,
  findLineSlots,
  listPairNumbers,
  numbersFitLine,
  PAIR_COUNT,
  usesGridNumber,
} from "./puzzle.ts";
import type { LineSlot, NumberPair, Puzzle, Solution } from "./puzzle.ts";

/**
 * Finds every solution by trying each pair in turn. Solutions are produced one at a time, so a
 * caller that only needs the first few can stop early.
 */
export function* generateSolutions(puzzle: Puzzle): Generator<Solution> {
  assertValidPuzzle(puzzle);
  const slots = findLineSlots(puzzle.line);
  const possiblePairs = findDifferentPairs(findCandidatePlacements(puzzle));
  for (const pairs of generatePairings(slots, puzzle.grid, possiblePairs, [])) {
    yield createSolution(puzzle, pairs);
  }
}

export function findAllSolutions(puzzle: Puzzle): Solution[] {
  return [...generateSolutions(puzzle)];
}

export function hasExactlyOneSolution(puzzle: Puzzle): boolean {
  const solutions = generateSolutions(puzzle);
  const hasFirstSolution = !solutions.next().done;
  const hasSecondSolution = !solutions.next().done;
  return hasFirstSolution && !hasSecondSolution;
}

function* generatePairings(
  slots: LineSlot[],
  remainingGridNumbers: number[],
  possiblePairs: NumberPair[],
  chosenPairs: NumberPair[],
): Generator<NumberPair[]> {
  if (chosenPairs.length === PAIR_COUNT) {
    yield chosenPairs;
    return;
  }

  const hasRoomInLine = (pair: NumberPair) =>
    numbersFitLine(slots, listPairNumbers([...chosenPairs, pair]));
  let untriedPairs = possiblePairs.filter(
    (pair) =>
      includeSumAndProduct(remainingGridNumbers, pair) && hasRoomInLine(pair),
  );

  for (const pair of findPairsForMostLimitedGridNumber(
    remainingGridNumbers,
    untriedPairs,
  )) {
    const nextGridNumbers = removeGridNumbers(remainingGridNumbers, pair);
    yield* generatePairings(slots, nextGridNumbers, untriedPairs, [
      ...chosenPairs,
      pair,
    ]);
    // Every solution with this pair has now been found, so later branches leave it out.
    untriedPairs = untriedPairs.filter((untriedPair) => untriedPair !== pair);
  }
}

/** Finds the grid number with the fewest possible pairs, and returns those pairs. */
function findPairsForMostLimitedGridNumber(
  gridNumbers: number[],
  pairs: NumberPair[],
): NumberPair[] {
  let fewestOptions = pairs;
  for (const gridNumber of gridNumbers) {
    const options = pairs.filter((pair) => usesGridNumber(pair, gridNumber));
    if (options.length < fewestOptions.length) {
      fewestOptions = options;
    }
  }
  return fewestOptions;
}

function includeSumAndProduct(
  gridNumbers: number[],
  { smaller, larger }: NumberPair,
): boolean {
  const product = smaller * larger;
  const sumIndex = gridNumbers.indexOf(smaller + larger);
  const productIndex = gridNumbers.findIndex(
    (number, index) => number === product && index !== sumIndex,
  );
  return sumIndex !== -1 && productIndex !== -1;
}

function removeGridNumbers(
  gridNumbers: number[],
  { smaller, larger }: NumberPair,
): number[] {
  const remainingNumbers = [...gridNumbers];
  remainingNumbers.splice(remainingNumbers.indexOf(smaller + larger), 1);
  remainingNumbers.splice(remainingNumbers.indexOf(smaller * larger), 1);
  return remainingNumbers;
}
