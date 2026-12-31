import { findGivenNumbers, findLineSlots, numbersFitLine } from "../puzzle.ts";
import type { LineEntry, LineSlot } from "../puzzle.ts";

type Blank = LineSlot & { lineIndex: number };

/** One of the numbers that has to go into the line, and the first and last places it could go. */
type NumberToPlace = {
  number: number;
  firstLineIndex: number;
  lastLineIndex: number;
};

/** Checks whether the line is in ascending order, with room for all of these numbers at once. */
export function hasRoomFor(line: LineEntry[], numbers: number[]): boolean {
  const givenNumbers = findGivenNumbers(line);
  const isAscending = givenNumbers.every(
    (number, index) => index === 0 || givenNumbers[index - 1] <= number,
  );
  return isAscending && numbersFitLine(findLineSlots(line), numbers);
}

/** Finds what one place in the line can hold, going by the nearest numbers on either side. */
export function findRangeBetweenNeighbours(
  line: LineEntry[],
  lineIndex: number,
): LineSlot {
  const otherEntries = line.map((entry, index) =>
    index === lineIndex ? null : entry,
  );
  return findLineSlots(otherEntries)[lineIndex];
}

export function isInRange(
  number: number,
  { lowest, highest }: LineSlot,
): boolean {
  return lowest <= number && number <= highest;
}

/**
 * Fills in the blanks that are certain to hold one of these numbers. This relies only on the line being in
 * ascending order. Nothing is certain if the numbers cannot all fit, so then the line is left alone.
 */
export function fillCertainBlanks(
  line: LineEntry[],
  numbers: number[],
): LineEntry[] {
  if (!hasRoomFor(line, numbers)) {
    return line;
  }
  const blanks = findBlanks(line);
  const numbersToPlace = findNumbersToPlace(
    blanks,
    findMissingNumbers(line, numbers),
  );
  if (numbersToPlace === null) {
    return line;
  }
  const filledLine = [...line];
  for (const blank of blanks) {
    const certainNumber = findCertainNumber(blank, numbersToPlace);
    if (certainNumber !== null) {
      filledLine[blank.lineIndex] = certainNumber;
    }
  }
  return filledLine;
}

function findBlanks(line: LineEntry[]): Blank[] {
  const slots = findLineSlots(line);
  return slots
    .map((slot, lineIndex) => ({ ...slot, lineIndex }))
    .filter(({ lineIndex }) => line[lineIndex] === null);
}

/** Each number already in the line accounts for one copy of that number. The rest are listed in ascending order. */
function findMissingNumbers(line: LineEntry[], numbers: number[]): number[] {
  const unusedEntries = [...line];
  const missingNumbers = numbers.filter((number) => {
    const lineIndex = unusedEntries.indexOf(number);
    if (lineIndex === -1) {
      return true;
    }
    unusedEntries[lineIndex] = null;
    return false;
  });
  return missingNumbers.sort((first, second) => first - second);
}

/** Returns null if the numbers cannot all fit in the blanks at once. */
function findNumbersToPlace(
  blanks: Blank[],
  ascendingNumbers: number[],
): NumberToPlace[] | null {
  const firstLineIndexes = placeInOrder(blanks, ascendingNumbers);
  const lastLineIndexes = placeInOrder(
    [...blanks].reverse(),
    [...ascendingNumbers].reverse(),
  )?.reverse();
  if (firstLineIndexes === null || lastLineIndexes === undefined) {
    return null;
  }
  return ascendingNumbers.map((number, position) => ({
    number,
    firstLineIndex: firstLineIndexes[position],
    lastLineIndex: lastLineIndexes[position],
  }));
}

/** Puts each number in the next blank that can hold it. Returns null if any number is left without one. */
function placeInOrder(blanks: Blank[], numbers: number[]): number[] | null {
  const lineIndexes: number[] = [];
  let nextBlank = 0;
  for (const number of numbers) {
    while (nextBlank < blanks.length && !isInRange(number, blanks[nextBlank])) {
      nextBlank++;
    }
    if (nextBlank === blanks.length) {
      return null;
    }
    lineIndexes.push(blanks[nextBlank].lineIndex);
    nextBlank++;
  }
  return lineIndexes;
}

/** A blank is certain when the numbers that must come before and after it leave only one possibility. */
function findCertainNumber(
  { lineIndex, lowest, highest }: Blank,
  numbersToPlace: NumberToPlace[],
): number | null {
  const numbersUpToHere = numbersToPlace.filter(
    ({ lastLineIndex }) => lastLineIndex <= lineIndex,
  );
  const numbersFromHere = numbersToPlace.filter(
    ({ firstLineIndex }) => firstLineIndex >= lineIndex,
  );
  const lowestPossible = Math.max(
    lowest,
    ...numbersUpToHere.map(({ number }) => number),
  );
  const highestPossible = Math.min(
    highest,
    ...numbersFromHere.map(({ number }) => number),
  );
  const isSelected = numbersToPlace.some(
    ({ number }) => number === lowestPossible,
  );
  return lowestPossible === highestPossible && isSelected
    ? lowestPossible
    : null;
}
