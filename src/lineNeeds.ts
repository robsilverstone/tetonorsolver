import {
  CELL_COUNT,
  findGivenNumbers,
  haveSameNumbers,
  listPairNumbers,
} from "./puzzle.ts";
import type { LineSlot, NumberPair, PairPlacement } from "./puzzle.ts";
import type { SolverState } from "./solverState.ts";

/** A given number, or a group of neighbouring blanks, that unsolved pairs still have to fill. */
export type LineNeed = {
  /** How many neighbouring blanks this is, or 0 for a given number. */
  blankCount: number;
  lowest: number;
  highest: number;
  /** The fewest numbers that unsolved pairs must supply. */
  missingCount: number;
};

export function findGivenNumberNeeds(state: SolverState): LineNeed[] {
  const { unusedGivenNumbers } = matchPlacedNumbers(state);
  const differentNumbers = [...new Set(unusedGivenNumbers)];
  return differentNumbers.map((number) => ({
    blankCount: 0,
    lowest: number,
    highest: number,
    missingCount: unusedGivenNumbers.filter(
      (unusedNumber) => unusedNumber === number,
    ).length,
  }));
}

function findBlankNeeds(state: SolverState): LineNeed[] {
  const { numbersInBlanks } = matchPlacedNumbers(state);
  const needs = findBlankRanges(state).map((range) => {
    const filledCount = numbersInBlanks.filter((number) =>
      isInRange(number, range),
    ).length;
    return { ...range, missingCount: range.blankCount - filledCount };
  });
  return needs.filter((need) => need.missingCount > 0);
}

export function findLineNeeds(state: SolverState): LineNeed[] {
  return [...findGivenNumberNeeds(state), ...findBlankNeeds(state)];
}

/** Finds what the same part of the line needs in another state, or undefined if it needs nothing there. */
export function findCurrentNeed(
  state: SolverState,
  need: LineNeed,
): LineNeed | undefined {
  return findLineNeeds(state).find(
    (otherNeed) =>
      haveSameRange(otherNeed, need) &&
      otherNeed.blankCount === need.blankCount,
  );
}

/** Says what the line needs, such as "there's one 21 in the line left to use". */
export function describeNeed({ missingCount, ...range }: LineNeed): string {
  if (range.blankCount === 0) {
    return missingCount === 1
      ? `there's one ${range.lowest} in the bottom strip left to use`
      : `there are ${spellOut(missingCount)} ${range.lowest}s in the ` +
          "bottom strip left to use";
  }
  if (range.blankCount === 1) {
    return `${describeBlanks(range)} needs a number`;
  }
  const numbers = missingCount === 1 ? "number" : "numbers";
  return (
    `${describeBlanks(range)} need ${spellOut(missingCount)} more ` +
    `${numbers}`
  );
}

/** Says what a pair could do about the need, to follow on from describing it. */
export function describeHelp({ blankCount, missingCount }: LineNeed): string {
  if (blankCount === 0) {
    return missingCount === 1 ? "use it" : "use them";
  }
  return blankCount === 1 ? "fill it" : "help to fill them";
}

/** Says why the line cannot do without a pair, which is named after a colon. */
export function describeRequiredPair(need: LineNeed, pairName: string): string {
  const { blankCount, missingCount, lowest } = need;
  if (blankCount === 1) {
    return (
      `only one pair left in the grid can fill ${describeBlanks(need)}: ` +
      `${pairName}`
    );
  }
  if (blankCount > 1) {
    const whatIsNeeded = describeMissingNumbers(need);
    return (
      `the bottom strip needs ${whatIsNeeded}, and can't get enough ` +
      `without this pair from the grid: ${pairName}`
    );
  }
  return missingCount === 1
    ? `only one pair left in the grid can use the ${lowest} in the ` +
        `bottom strip: ${pairName}`
    : `the ${lowest}s in the bottom strip can't all be used without this ` +
        `pair from the grid: ${pairName}`;
}

export function describeUnmetNeed(state: SolverState, need: LineNeed): string {
  const { blankCount, missingCount, lowest } = need;
  const mostSupplied = countMostNumbersSupplied(
    findPairsThatSupply(state, need),
    need,
  );
  const isWholeLineBlank = blankCount === CELL_COUNT;
  if (isWholeLineBlank) {
    const pairs =
      missingCount === 2
        ? "one more pair"
        : `${spellOut(missingCount / 2)} more pairs`;
    const supply =
      mostSupplied === 0
        ? "can't make any"
        : `can only make ${spellOut(mostSupplied / 2)}`;
    return `the grid needs ${pairs}, but the numbers left in it ${supply}`;
  }
  if (blankCount === 1) {
    return `no pair left in the grid can fill ${describeBlanks(need)}`;
  }
  if (blankCount > 1) {
    const supply =
      mostSupplied === 0 ? "have none" : `only have ${spellOut(mostSupplied)}`;
    return (
      `the bottom strip needs ${describeMissingNumbers(need)}, but the pairs ` +
      `left in the grid ${supply}`
    );
  }
  if (missingCount === 1) {
    return `no pair left in the grid can use the ${lowest} in the bottom strip`;
  }
  const supply =
    mostSupplied === 0
      ? "can't use any"
      : `can only use ${spellOut(mostSupplied)}`;
  return (
    `${describeNeed(need)}, but the pairs left in the grid ${supply} of ` +
    "them"
  );
}

/** Such as "three more numbers from 6 to 10". */
function describeMissingNumbers({
  missingCount,
  lowest,
  highest,
}: LineNeed): string {
  const numbers =
    missingCount === 1
      ? "one more number"
      : `${spellOut(missingCount)} more numbers`;
  if (highest === Infinity) {
    return `${numbers} of ${lowest} or above`;
  }
  return lowest === 1
    ? `${numbers} up to ${highest}`
    : `${numbers} from ${lowest} to ${highest}`;
}

/** Says where the numbers might have come from, to follow on from a problem with the need. */
export function describeLostSource(
  { blankCount, missingCount, lowest }: LineNeed,
  pairNames: string,
): string {
  if (blankCount === 1) {
    return `That blank could have been filled by ${pairNames}`;
  }
  if (blankCount > 1) {
    return `Those numbers could have come from ${pairNames}`;
  }
  return (
    `${missingCount === 1 ? `That ${lowest}` : `Those ${lowest}s`} could ` +
    `have come from ${pairNames}`
  );
}

/** A group of neighbouring blanks, and how many more numbers it can hold. */
export type BlankGroup = {
  blankCount: number;
  description: string;
  spacesLeft: number;
  isOnlyPlaceFor: (number: number) => boolean;
};

export function findBlankGroups(state: SolverState): BlankGroup[] {
  const placedNumbers = listPairNumbers(state.placed);
  return findBlankRanges(state).map((range) => {
    // A blank between two equal given numbers has the same range as they do, so they share the space.
    const slotCount = state.slots.filter((slot) =>
      haveSameRange(slot, range),
    ).length;
    const slotsElsewhere = state.slots.filter(
      (slot) => !haveSameRange(slot, range),
    );
    const fitsElsewhere = (number: number) =>
      slotsElsewhere.some((slot) => isInRange(number, slot));
    const isOnlyPlaceFor = (number: number) =>
      isInRange(number, range) && !fitsElsewhere(number);
    const spacesUsed = placedNumbers.filter(isOnlyPlaceFor).length;
    return {
      blankCount: range.blankCount,
      description: describeBlanks(range),
      spacesLeft: slotCount - spacesUsed,
      isOnlyPlaceFor,
    };
  });
}

/** The range of numbers that a group of neighbouring blanks can hold. */
type BlankRange = LineSlot & { blankCount: number };

/** Lists each different range that blanks in the line can have. */
function findBlankRanges(state: SolverState): BlankRange[] {
  const blankSlots = state.slots.filter(
    (_, index) => state.line[index] === null,
  );
  const blankRanges: BlankRange[] = [];
  for (const slot of blankSlots) {
    const previousRange = blankRanges.at(-1);
    if (previousRange !== undefined && haveSameRange(previousRange, slot)) {
      previousRange.blankCount++;
    } else {
      blankRanges.push({ ...slot, blankCount: 1 });
    }
  }
  return blankRanges;
}

export function countNumbersSupplied(pair: NumberPair, need: LineNeed): number {
  return (
    Number(isInRange(pair.smaller, need)) + Number(isInRange(pair.larger, need))
  );
}

export function findPairsThatSupply(
  state: SolverState,
  need: LineNeed,
): PairPlacement[] {
  return state.candidates.filter(
    (candidate) => countNumbersSupplied(candidate, need) > 0,
  );
}

/** Finds a pair that must be placed because the need cannot be met without it. */
export function findRequiredPair(
  state: SolverState,
  need: LineNeed,
): PairPlacement | null {
  const supplyingPairs = findPairsThatSupply(state, need);
  const requiredPair = supplyingPairs.find((pair) => {
    const alternativePairs = supplyingPairs.filter(
      (otherPair) => !haveSameNumbers(otherPair, pair),
    );
    return countMostNumbersSupplied(alternativePairs, need) < need.missingCount;
  });
  return requiredPair ?? null;
}

export function canMeetNeed(state: SolverState, need: LineNeed): boolean {
  return (
    countMostNumbersSupplied(findPairsThatSupply(state, need), need) >=
    need.missingCount
  );
}

/** Each grid cell belongs to one pair, so only the pair that supplies the most is counted for it. */
export function countMostNumbersSupplied(
  supplyingPairs: PairPlacement[],
  need: LineNeed,
): number {
  const mostBySumCell: number[] = Array(CELL_COUNT).fill(0);
  const mostByProductCell: number[] = Array(CELL_COUNT).fill(0);
  for (const pair of supplyingPairs) {
    const { sumCell, productCell } = pair;
    const suppliedCount = countNumbersSupplied(pair, need);
    mostBySumCell[sumCell] = Math.max(suppliedCount, mostBySumCell[sumCell]);
    mostByProductCell[productCell] = Math.max(
      suppliedCount,
      mostByProductCell[productCell],
    );
  }
  return Math.min(addUp(mostBySumCell), addUp(mostByProductCell));
}

function addUp(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}

/** Matches placed numbers to equal given numbers first. The rest must be in blanks. */
function matchPlacedNumbers(state: SolverState): {
  unusedGivenNumbers: number[];
  numbersInBlanks: number[];
} {
  const unusedGivenNumbers = findGivenNumbers(state.line);
  const numbersInBlanks: number[] = [];
  for (const number of listPairNumbers(state.placed)) {
    const givenIndex = unusedGivenNumbers.indexOf(number);
    if (givenIndex === -1) {
      numbersInBlanks.push(number);
    } else {
      unusedGivenNumbers.splice(givenIndex, 1);
    }
  }
  return { unusedGivenNumbers, numbersInBlanks };
}

function isInRange(number: number, { lowest, highest }: LineSlot): boolean {
  return number >= lowest && number <= highest;
}

export function haveSameRange(first: LineSlot, second: LineSlot): boolean {
  return first.lowest === second.lowest && first.highest === second.highest;
}

/** Such as "the four blanks between 5 and 8 in the line". */
export function describeBlanks({
  blankCount,
  lowest,
  highest,
}: BlankRange): string {
  const blanks =
    blankCount === 1 ? "the blank" : `the ${spellOut(blankCount)} blanks`;
  if (blankCount === CELL_COUNT) {
    return `${blanks} in the bottom strip`;
  }
  if (highest === Infinity) {
    return `${blanks} after ${lowest} in the bottom strip`;
  }
  const position =
    lowest === 1 ? `before ${highest}` : `between ${lowest} and ${highest}`;
  return `${blanks} ${position} in the bottom strip`;
}

const numberWords = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
];

/** Spells out small numbers, so that a count is not mistaken for a number in the puzzle. */
export function spellOut(count: number): string {
  return numberWords[count] ?? String(count);
}
