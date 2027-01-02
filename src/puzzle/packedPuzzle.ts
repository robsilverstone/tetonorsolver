import { HIGHEST_GRID_NUMBER } from "./difficulty.ts";
import { CELL_COUNT, haveSameNumbers } from "./puzzle.ts";
import type { LineEntry, NumberPair, Puzzle } from "./puzzle.ts";
import {
  createPuzzle,
  listAllowedPairs,
  shuffleIndexes,
} from "./puzzleBuilder.ts";

/** Each digit is 0 to 9 or a to f. */
const DIGITS_FOR_LINE = 4;
const DIGITS_FOR_PAIRS = 16;

/** How many characters one packed puzzle has. */
export const PACKED_LENGTH = DIGITS_FOR_LINE + DIGITS_FOR_PAIRS;

/** Every pair that a puzzle can use. Any change to this list means that puzzles already packed cannot be read. */
const possiblePairs = listAllowedPairs(HIGHEST_GRID_NUMBER, []);

const PAIR_COUNT = CELL_COUNT / 2;

/** Puzzles have to be this small for thousands of them to be a quick download on a poor connection. */
export function packPuzzle(pairs: NumberPair[], line: LineEntry[]): string {
  const shownPlaces = line.map((entry) => (entry === null ? "0" : "1"));
  const packedLine = parseInt(shownPlaces.join(""), 2).toString(16);
  const pairIndexes = pairs.map((pair) =>
    possiblePairs.findIndex((other) => haveSameNumbers(other, pair)),
  );
  const packedPairs = combineIndexes(pairIndexes).toString(16);
  return (
    packedLine.padStart(DIGITS_FOR_LINE, "0") +
    packedPairs.padStart(DIGITS_FOR_PAIRS, "0")
  );
}

/** Puts the grid in a new random order each time. The order makes no difference to how the puzzle is solved. */
export function unpackPuzzle(packedPuzzle: string): Puzzle {
  const packedLine = packedPuzzle.slice(0, DIGITS_FOR_LINE);
  const packedPairs = packedPuzzle.slice(DIGITS_FOR_LINE);
  const shownPlaces = parseInt(packedLine, 16)
    .toString(2)
    .padStart(CELL_COUNT, "0");
  const blankIndexes = [...shownPlaces].flatMap((place, index) =>
    place === "0" ? [index] : [],
  );
  const pairIndexes = separateIndexes(BigInt(`0x${packedPairs}`));
  return createPuzzle({
    pairs: pairIndexes.map((index) => possiblePairs[index]),
    blankIndexes,
    gridOrder: shuffleIndexes(CELL_COUNT, Math.random),
  });
}

/**
 * Turns the indexes of a puzzle's pairs into one number. Every possible set of pairs has its own number, counting up from
 * 0 with none left out, which is what keeps the number short. This is called the combinatorial number system.
 */
function combineIndexes(pairIndexes: number[]): bigint {
  const ascendingIndexes = [...pairIndexes].sort(
    (first, second) => first - second,
  );
  return ascendingIndexes.reduce(
    // A puzzle can use a pair twice, but the method needs every index to be different. Adding 0, 1, 2 and so on does that.
    (total, pairIndex, position) =>
      total + countCombinations(pairIndex + position, position + 1),
    0n,
  );
}

/** Does the opposite of combineIndexes, starting with the highest index. */
function separateIndexes(combinedIndexes: bigint): number[] {
  const pairIndexes: number[] = [];
  let remainder = combinedIndexes;
  let index = possiblePairs.length + PAIR_COUNT;
  for (let position = PAIR_COUNT - 1; position >= 0; position--) {
    while (countCombinations(index, position + 1) > remainder) {
      index--;
    }
    remainder -= countCombinations(index, position + 1);
    pairIndexes.push(index - position);
  }
  return pairIndexes;
}

/** Counts the ways to choose some of these items, when their order does not matter. */
function countCombinations(itemCount: number, chosenCount: number): bigint {
  let count = 1n;
  for (let chosen = 0; chosen < chosenCount; chosen++) {
    count = (count * BigInt(itemCount - chosen)) / BigInt(chosen + 1);
  }
  return count;
}
