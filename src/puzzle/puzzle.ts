export const CELL_COUNT = 16;

/** A quick puzzle has far fewer grid numbers than the others. */
export const QUICK_CELL_COUNT = 6;

/** A blank entry in the line is null. */
export type LineEntry = number | null;

/** The grid is read left to right, top to bottom. The line is in ascending order. */
export type Puzzle = {
  grid: number[];
  line: LineEntry[];
};

export type NumberPair = {
  smaller: number;
  larger: number;
};

/** A pair of line numbers, with the grid cells that hold its sum and its product. */
export type PairPlacement = NumberPair & {
  sumCell: number;
  productCell: number;
};

export type Solution = {
  placements: PairPlacement[];
  line: number[];
};

/** The range of numbers that one entry in the line can hold. */
export type LineSlot = {
  lowest: number;
  highest: number;
};

export function assertValidPuzzle(puzzle: Puzzle): void {
  if (![CELL_COUNT, QUICK_CELL_COUNT].includes(puzzle.grid.length)) {
    throw new Error(
      `The grid must have ${CELL_COUNT} numbers, or ${QUICK_CELL_COUNT} ` +
        "for a quick puzzle, but it has " +
        `${puzzle.grid.length}.`,
    );
  }
  if (puzzle.line.length !== puzzle.grid.length) {
    throw new Error(
      `The bottom strip must have ${puzzle.grid.length} entries, but it has ` +
        `${puzzle.line.length}.`,
    );
  }

  const givenNumbers = findGivenNumbers(puzzle.line);
  for (const number of [...puzzle.grid, ...givenNumbers]) {
    if (!Number.isSafeInteger(number) || number < 1) {
      throw new Error(
        `Every number must be a positive whole number, but found ${number}.`,
      );
    }
  }
  for (let index = 1; index < givenNumbers.length; index++) {
    if (givenNumbers[index] < givenNumbers[index - 1]) {
      throw new Error(
        "The numbers in the bottom strip must be in ascending order.",
      );
    }
  }
}

/** Each pair uses two grid numbers: its sum and its product. */
export function countPairs({ grid }: Puzzle): number {
  return grid.length / 2;
}

export function findGivenNumbers(line: LineEntry[]): number[] {
  return line.filter((entry) => entry !== null);
}

/** Finds the two numbers with this sum and product, if they are whole numbers. */
export function findPairFromSumAndProduct(
  sum: number,
  product: number,
): NumberPair | null {
  const difference = Math.sqrt(sum * sum - 4 * product);
  if (!Number.isInteger(difference)) {
    return null;
  }
  return { smaller: (sum - difference) / 2, larger: (sum + difference) / 2 };
}

/** Finds every way that two grid cells can be the sum and product of one pair that has room in the line. */
export function findCandidatePlacements({
  grid,
  line,
}: Puzzle): PairPlacement[] {
  const slots = findLineSlots(line);
  const placements = findPlacementsInGrid(grid);
  return placements.filter(({ smaller, larger }) =>
    numbersFitLine(slots, [smaller, larger]),
  );
}

/**
 * Finds the pairs whose two grid numbers have no possible partner except each other. Copies of a grid number count as one,
 * so two 12s and two 20s that only go together are one isolated pair.
 */
export function findIsolatedPairs(puzzle: Puzzle): NumberPair[] {
  const options = findDifferentPairs(findCandidatePlacements(puzzle));
  return options.filter(({ smaller, larger }) => {
    const optionsForEither = options.filter(
      (option) =>
        usesGridNumber(option, smaller + larger) ||
        usesGridNumber(option, smaller * larger),
    );
    return optionsForEither.length === 1;
  });
}

/** Finds every way that two grid cells can be the sum and product of one pair, whatever is in the line. */
export function findPlacementsInGrid(grid: number[]): PairPlacement[] {
  return grid.flatMap((_, cell) => findPlacementsForSumCell(grid, cell));
}

function findPlacementsForSumCell(
  grid: number[],
  sumCell: number,
): PairPlacement[] {
  const placements: PairPlacement[] = [];
  for (let productCell = 0; productCell < grid.length; productCell++) {
    const pair = findPairFromSumAndProduct(grid[sumCell], grid[productCell]);
    if (pair !== null && productCell !== sumCell) {
      placements.push({ ...pair, sumCell, productCell });
    }
  }
  return placements;
}

/** Works out the range of each line entry from the nearest given numbers on either side. */
export function findLineSlots(line: LineEntry[]): LineSlot[] {
  return line.map((entry, index) => {
    if (entry !== null) {
      return { lowest: entry, highest: entry };
    }
    const givenNumbersBefore = findGivenNumbers(line.slice(0, index));
    const givenNumbersAfter = findGivenNumbers(line.slice(index + 1));
    return {
      lowest: givenNumbersBefore.at(-1) ?? 1,
      highest: givenNumbersAfter.at(0) ?? Infinity,
    };
  });
}

export function isInRange(
  number: number,
  { lowest, highest }: LineSlot,
): boolean {
  return lowest <= number && number <= highest;
}

/** Checks whether the numbers can all sit in the line at once, each in its own slot. */
export function numbersFitLine(slots: LineSlot[], numbers: number[]): boolean {
  // This check runs very often, and a typed array sorts numbers faster than an ordinary one.
  const ascendingNumbers = Float64Array.from(numbers).sort();
  let slotIndex = 0;
  for (const number of ascendingNumbers) {
    while (slotIndex < slots.length && slots[slotIndex].highest < number) {
      slotIndex++;
    }
    if (slotIndex === slots.length || slots[slotIndex].lowest > number) {
      return false;
    }
    slotIndex++;
  }
  return true;
}

/** Neighbouring blanks in the line, and the range of numbers that they can hold. */
type Gap = LineSlot & { blankCount: number };

/**
 * Checks for a lack of room that a person could see at a glance. A number belongs in a gap if it could not go in any
 * other gap. A gap is full once as many numbers belong in it as it has blanks, which can settle where others belong.
 * Anything subtler means weighing up several gaps at once, so it is not noticed here.
 */
export function visiblyLackRoom(line: LineEntry[], numbers: number[]): boolean {
  let openGaps = findGaps(line);
  let numbersLeft = leaveOutGivenNumbers(numbers, line);
  while (true) {
    const choices = numbersLeft.map((number) => ({
      number,
      gaps: openGaps.filter(
        ({ lowest, highest }) => lowest <= number && number <= highest,
      ),
    }));
    if (choices.some(({ gaps }) => gaps.length === 0)) {
      return true;
    }
    const countNumbersIn = (gap: Gap) =>
      choices.filter(({ gaps }) => gaps.length === 1 && gaps[0] === gap).length;
    if (openGaps.some((gap) => countNumbersIn(gap) > gap.blankCount)) {
      return true;
    }
    const fullGaps = openGaps.filter(
      (gap) => countNumbersIn(gap) === gap.blankCount,
    );
    if (fullGaps.length === 0) {
      return false;
    }
    const isInFullGap = (gaps: Gap[]) =>
      gaps.length === 1 && fullGaps.includes(gaps[0]);
    numbersLeft = choices
      .filter(({ gaps }) => !isInFullGap(gaps))
      .map(({ number }) => number);
    openGaps = openGaps.filter((gap) => !fullGaps.includes(gap));
  }
}

function findGaps(line: LineEntry[]): Gap[] {
  const gaps: Gap[] = [];
  findLineSlots(line).forEach((slot, index) => {
    const isBlank = line[index] === null;
    const followsBlank = index > 0 && line[index - 1] === null;
    if (isBlank && followsBlank) {
      gaps[gaps.length - 1].blankCount++;
    } else if (isBlank) {
      gaps.push({ ...slot, blankCount: 1 });
    }
  });
  return gaps;
}

/** Numbers that the line already gives do not need a blank. */
function leaveOutGivenNumbers(numbers: number[], line: LineEntry[]): number[] {
  const unusedGivenNumbers = findGivenNumbers(line);
  return numbers.filter((number) => {
    const givenIndex = unusedGivenNumbers.indexOf(number);
    if (givenIndex === -1) {
      return true;
    }
    unusedGivenNumbers.splice(givenIndex, 1);
    return false;
  });
}

export function haveSameNumbers(
  first: NumberPair,
  second: NumberPair,
): boolean {
  return first.smaller === second.smaller && first.larger === second.larger;
}

export function includesPair(pairs: NumberPair[], pair: NumberPair): boolean {
  return pairs.some((otherPair) => haveSameNumbers(otherPair, pair));
}

/** Repeated grid numbers allow the same pair in several places. This keeps one of each. */
export function findDifferentPairs<Pair extends NumberPair>(
  pairs: Pair[],
): Pair[] {
  const differentPairs: Pair[] = [];
  for (const pair of pairs) {
    if (!includesPair(differentPairs, pair)) {
      differentPairs.push(pair);
    }
  }
  return differentPairs;
}

export function usesGridNumber(
  { smaller, larger }: NumberPair,
  gridNumber: number,
): boolean {
  return smaller + larger === gridNumber || smaller * larger === gridNumber;
}

export function listPairNumbers(pairs: NumberPair[]): number[] {
  const numbers: number[] = [];
  for (const { smaller, larger } of pairs) {
    numbers.push(smaller, larger);
  }
  return numbers;
}

/**
 * Builds a solution from its pairs. Where the grid repeats a number, the matching cells are
 * interchangeable, so they are filled in reading order and equal solutions always look the same.
 */
export function createSolution(puzzle: Puzzle, pairs: NumberPair[]): Solution {
  const orderedPairs = [...pairs].sort(comparePairs);
  const usedCells = new Set<number>();

  function takeUnusedCell(gridNumber: number): number {
    const unusedCell = puzzle.grid.findIndex(
      (number, cell) => number === gridNumber && !usedCells.has(cell),
    );
    usedCells.add(unusedCell);
    return unusedCell;
  }

  const placements = orderedPairs.map(({ smaller, larger }) => ({
    smaller,
    larger,
    sumCell: takeUnusedCell(smaller + larger),
    productCell: takeUnusedCell(smaller * larger),
  }));
  const line = listPairNumbers(orderedPairs).sort(
    (first, second) => first - second,
  );
  return { placements, line };
}

/** Puts pairs in order of their smaller number, then of their larger number. */
export function comparePairs(first: NumberPair, second: NumberPair): number {
  if (first.smaller !== second.smaller) {
    return first.smaller - second.smaller;
  }
  return first.larger - second.larger;
}
