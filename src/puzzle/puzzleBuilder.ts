import { hasExactlyOneSolution } from "./bruteForceSolver.ts";
import { measureDistance } from "./difficulty.ts";
import type { Difficulty, SizeTarget } from "./difficulty.ts";
import { countPairs, findIsolatedPairs, listPairNumbers } from "./puzzle.ts";
import type { NumberPair, Puzzle } from "./puzzle.ts";
import {
  countStagesAtOnce,
  countTechniques,
  generateStages,
  listTechniqueNames,
  MOST_STAGES_AT_ONCE,
} from "../logic/solvingStage.ts";
import type { SolvingStage } from "../logic/solvingStage.ts";
import { HIGHEST_GRID_NUMBER } from "./difficulty.ts";
import { EIGHT_SUMS_EIGHT_PRODUCTS } from "../logic/techniques/eightSumsEightProducts.ts";

/** Returns a number from 0 up to, but not including, 1. */
export type RandomSource = () => number;

export type BuilderOptions = {
  difficulty: Difficulty;
  /** Leave this out to have one of the difficulty's usual counts. */
  blankCount?: number;
  /** The grids of earlier puzzles, starting with the latest. The new puzzle avoids the numbers in the first few. */
  recentGrids?: number[][];
  random?: RandomSource;
};

/** What the pairs in one puzzle have to be like. */
type PairRules = {
  pairCount: number;
  allowedPairs: NumberPair[];
  canRepeatGridNumbers: boolean;
  sizeTarget: SizeTarget;
  hasOneBigNumber: boolean;
  largestGap: number;
  highestAverageGridNumber: number;
};

/** The choices that make up a puzzle, kept separate so that one can change at a time. */
type Draft = {
  pairs: NumberPair[];
  blankIndexes: number[];
  gridOrder: number[];
};

/** Very small grid numbers are too easy to pair up. */
export const LOWEST_GRID_NUMBER = 6;

/** The highest line number is set automatically. */
export const HIGHEST_LINE_NUMBER = Math.ceil(
  HIGHEST_GRID_NUMBER / LOWEST_GRID_NUMBER,
);

/** Half of all puzzles have no repeated grid numbers. The rest are left to chance, and nearly all of them repeat one. */
export const SHARE_THAT_CAN_REPEAT = 1 / 2;

/** The share of puzzles where one number is clearly larger than the rest, in the difficulties that have them. */
export const SHARE_WITH_ONE_BIG_NUMBER = 1 / 3;

/** The big number is at least this many times larger than the next one down. */
export const SMALLEST_BIG_NUMBER_GAP = 1.4;

export const LOWEST_BIG_NUMBER = 175;

/** Gaps between smaller numbers are not noticeable. */
export const LOWEST_NUMBER_WITH_GAP_LIMIT = 100;

/** Mind-bending takes about 10 on average, so this is only reached if the puzzle asked for is nearly impossible. */
const MAXIMUM_ATTEMPTS = 100;

/** This nearly always finds the right sizes, except when Easy avoids the latest puzzle. More would keep players waiting. */
const MAXIMUM_DRAWS = 100_000;

/** After this many changes in a row that get no closer, starting again is quicker. */
const MAXIMUM_WASTED_CHANGES = 250;

/** Builds a puzzle with exactly one solution, which a person can enjoy finding. */
export function buildPuzzle({
  difficulty,
  recentGrids = [],
  random = Math.random,
  blankCount = chooseBlankCount(difficulty, random),
}: BuilderOptions): Puzzle {
  if (
    !Number.isInteger(blankCount) ||
    blankCount < 0 ||
    blankCount > difficulty.cellCount
  ) {
    throw new Error(
      `The number of blanks must be a whole number from 0 to ` +
        `${difficulty.cellCount}.`,
    );
  }
  const stepRules =
    random() < difficulty.shareWithOnlyLevel0
      ? allowOnlyLevel0(difficulty)
      : difficulty;
  // Choosing again for each attempt would favour the kinds of puzzle that are easier to build.
  const hasOneBigNumber =
    difficulty.bigNumberSizeTargets.length > 0 &&
    random() < SHARE_WITH_ONE_BIG_NUMBER;
  const sizeTarget = chooseRandom(
    hasOneBigNumber ? difficulty.bigNumberSizeTargets : difficulty.sizeTargets,
    random,
  );
  const highestGridNumber = hasOneBigNumber
    ? Math.min(
        sizeTarget.highest * difficulty.largestGap,
        difficulty.highestGridNumber,
      )
    : sizeTarget.highest;
  const canRepeatGridNumbers = random() < SHARE_THAT_CAN_REPEAT;
  const gridsToAvoid = recentGrids.slice(0, difficulty.recentPuzzlesToAvoid);
  // If nothing can be found, this avoids one puzzle fewer each time, starting with the oldest.
  for (let count = gridsToAvoid.length; count >= 0; count--) {
    const pairRules: PairRules = {
      pairCount: difficulty.cellCount / 2,
      allowedPairs: listAllowedPairs(
        highestGridNumber,
        gridsToAvoid.slice(0, count).flat(),
      ),
      canRepeatGridNumbers,
      sizeTarget,
      hasOneBigNumber,
      largestGap: difficulty.largestGap,
      highestAverageGridNumber: difficulty.highestAverageGridNumber,
    };
    const puzzle = tryToBuild(pairRules, blankCount, stepRules, random);
    if (puzzle !== null) {
      return puzzle;
    }
  }
  throw new Error(
    `No ${difficulty.name} puzzle with ${blankCount} blanks could be found.`,
  );
}

function allowOnlyLevel0(difficulty: Difficulty): Difficulty {
  return {
    ...difficulty,
    highestLevel: 0,
    requiredLevels: [],
    fewestTechniques: 0,
    mostZeros: Infinity,
    mostZerosAtStart: Infinity,
  };
}

function chooseBlankCount(
  { cellCount, givenNumberCounts }: Difficulty,
  random: RandomSource,
): number {
  return cellCount - chooseRandom(givenNumberCounts, random);
}

function tryToBuild(
  pairRules: PairRules,
  blankCount: number,
  difficulty: Difficulty,
  random: RandomSource,
): Puzzle | null {
  for (let attempt = 0; attempt < MAXIMUM_ATTEMPTS; attempt++) {
    const draft = createDraftWithOneSolution(pairRules, blankCount, random);
    if (draft === null) {
      return null;
    }
    const puzzle = changeUntilRight(draft, pairRules, difficulty, random);
    if (puzzle !== null) {
      return puzzle;
    }
  }
  return null;
}

/**
 * Makes one small change at a time, and keeps those that get no further from the difficulty. Returns null if that stops
 * making progress.
 */
function changeUntilRight(
  firstDraft: Draft,
  pairRules: PairRules,
  difficulty: Difficulty,
  random: RandomSource,
): Puzzle | null {
  let bestDraft = firstDraft;
  let bestDistance = measurePuzzle(createPuzzle(firstDraft), difficulty);
  let wastedChangeCount = 0;
  while (bestDistance > 0 && wastedChangeCount < MAXIMUM_WASTED_CHANGES) {
    wastedChangeCount++;
    const draft = changeDraft(bestDraft, pairRules, random);
    const puzzle = createPuzzle(draft);
    if (!hasExactlyOneSolution(puzzle)) {
      continue;
    }
    const distance = measurePuzzle(puzzle, difficulty);
    if (distance < bestDistance) {
      wastedChangeCount = 0;
    }
    if (distance <= bestDistance) {
      bestDraft = draft;
      bestDistance = distance;
    }
  }
  return bestDistance === 0 ? createPuzzle(bestDraft) : null;
}

/** Measures how far a puzzle is from the difficulty. A puzzle that is too hard, or no fun, is as far away as can be. */
function measurePuzzle(puzzle: Puzzle, difficulty: Difficulty): number {
  const stages: SolvingStage[] = [];
  for (const stage of generateStages(puzzle)) {
    if (stage.level > difficulty.highestLevel || !isEnjoyable(stage)) {
      return Infinity;
    }
    stages.push(stage);
  }
  if (stages.length < countPairs(puzzle)) {
    return Infinity;
  }
  const levels = stages.map(({ level }) => level);
  const unwantedPairCount = difficulty.allowsIsolatedPairs
    ? 0
    : findIsolatedPairs(puzzle).length;
  return (
    measureDistance(levels, countTechniques(stages), difficulty) +
    unwantedPairCount
  );
}

function isEnjoyable(stage: SolvingStage): boolean {
  return (
    countStagesAtOnce(stage) <= MOST_STAGES_AT_ONCE &&
    !listTechniqueNames([stage]).includes(EIGHT_SUMS_EIGHT_PRODUCTS)
  );
}

/** Lists every pair whose sum and product can both go in the grid. */
function listAllowedPairs(
  highestGridNumber: number,
  gridNumbersToAvoid: number[],
): NumberPair[] {
  const numbersToAvoid = new Set(gridNumbersToAvoid);
  const isAllowed = (gridNumber: number) =>
    LOWEST_GRID_NUMBER <= gridNumber &&
    gridNumber <= highestGridNumber &&
    !numbersToAvoid.has(gridNumber);
  const lineNumbers = listNumbersUpTo(HIGHEST_LINE_NUMBER);
  return lineNumbers
    .flatMap((larger) =>
      listNumbersUpTo(larger).map((smaller) => ({ smaller, larger })),
    )
    .filter((pair) => listGridNumbers([pair]).every(isAllowed));
}

/** Returns null if the pairs never turn out to be the right sizes. */
function createDraftWithOneSolution(
  pairRules: PairRules,
  blankCount: number,
  random: RandomSource,
): Draft | null {
  while (true) {
    const pairs = drawPairs(pairRules, random);
    if (pairs === null) {
      return null;
    }
    const cellCount = pairs.length * 2;
    const draft = {
      pairs,
      blankIndexes: shuffleIndexes(cellCount, random).slice(0, blankCount),
      gridOrder: shuffleIndexes(cellCount, random),
    };
    if (hasExactlyOneSolution(createPuzzle(draft))) {
      return draft;
    }
  }
}

function drawPairs(
  pairRules: PairRules,
  random: RandomSource,
): NumberPair[] | null {
  for (let draw = 0; draw < MAXIMUM_DRAWS; draw++) {
    const pairs: NumberPair[] = [];
    while (pairs.length < pairRules.pairCount) {
      const pair = chooseRandom(pairRules.allowedPairs, random);
      if (areRepeatsAllowed([...pairs, pair], pairRules)) {
        pairs.push(pair);
      }
    }
    if (areSizesRight(pairs, pairRules)) {
      return pairs;
    }
  }
  return null;
}

function areRepeatsAllowed(
  pairs: NumberPair[],
  { canRepeatGridNumbers }: PairRules,
): boolean {
  const gridNumbers = listGridNumbers(pairs);
  return (
    canRepeatGridNumbers || new Set(gridNumbers).size === gridNumbers.length
  );
}

function areSizesRight(
  pairs: NumberPair[],
  {
    sizeTarget,
    hasOneBigNumber,
    largestGap,
    highestAverageGridNumber,
  }: PairRules,
): boolean {
  const largestFirst = listGridNumbers(pairs).sort(
    (first, second) => second - first,
  );
  const [largest, secondLargest] = largestFirst;
  if (hasOneBigNumber && !isBigNumber(largest, secondLargest)) {
    return false;
  }
  const targetNumber = hasOneBigNumber ? secondLargest : largest;
  const total = largestFirst.reduce((sum, number) => sum + number, 0);
  return (
    sizeTarget.lowest <= targetNumber &&
    targetNumber <= sizeTarget.highest &&
    total / largestFirst.length <= highestAverageGridNumber &&
    areGapsSmallEnough(largestFirst, largestGap)
  );
}

function isBigNumber(largest: number, secondLargest: number): boolean {
  return (
    largest >= LOWEST_BIG_NUMBER &&
    largest >= secondLargest * SMALLEST_BIG_NUMBER_GAP
  );
}

function areGapsSmallEnough(
  largestFirst: number[],
  largestGap: number,
): boolean {
  return largestFirst
    .slice(0, -1)
    .every(
      (number, index) =>
        number < LOWEST_NUMBER_WITH_GAP_LIMIT ||
        number <= largestFirst[index + 1] * largestGap,
    );
}

function listGridNumbers(pairs: NumberPair[]): number[] {
  return pairs.flatMap(({ smaller, larger }) => [
    smaller + larger,
    smaller * larger,
  ]);
}

function createPuzzle({ pairs, blankIndexes, gridOrder }: Draft): Puzzle {
  const gridNumbers = listGridNumbers(pairs);
  const lineNumbers = listPairNumbers(pairs).sort(
    (first, second) => first - second,
  );
  return {
    grid: gridOrder.map((index) => gridNumbers[index]),
    line: lineNumbers.map((number, index) =>
      blankIndexes.includes(index) ? null : number,
    ),
  };
}

function changeDraft(
  draft: Draft,
  pairRules: PairRules,
  random: RandomSource,
): Draft {
  return random() < 0.5
    ? replaceOnePair(draft, pairRules, random)
    : moveOneBlank(draft, random);
}

/** This always ends, because the pair that it replaces is one of the choices. */
function replaceOnePair(
  draft: Draft,
  pairRules: PairRules,
  random: RandomSource,
): Draft {
  while (true) {
    const replacedIndex = chooseRandomIndex(draft.pairs.length, random);
    const newPair = chooseRandom(pairRules.allowedPairs, random);
    const pairs = draft.pairs.map((pair, index) =>
      index === replacedIndex ? newPair : pair,
    );
    if (
      areRepeatsAllowed(pairs, pairRules) &&
      areSizesRight(pairs, pairRules)
    ) {
      return { ...draft, pairs };
    }
  }
}

function moveOneBlank(draft: Draft, random: RandomSource): Draft {
  const shuffledIndexes = shuffleIndexes(draft.gridOrder.length, random);
  const newBlankIndex = shuffledIndexes.find(
    (index) => !draft.blankIndexes.includes(index),
  );
  const movedPosition = chooseRandomIndex(draft.blankIndexes.length, random);
  if (newBlankIndex === undefined || draft.blankIndexes.length === 0) {
    return draft;
  }
  const blankIndexes = draft.blankIndexes.map((blankIndex, position) =>
    position === movedPosition ? newBlankIndex : blankIndex,
  );
  return { ...draft, blankIndexes };
}

function listNumbersUpTo(highest: number): number[] {
  return Array.from({ length: highest }, (_, index) => index + 1);
}

function shuffleIndexes(length: number, random: RandomSource): number[] {
  const indexes = Array.from({ length }, (_, index) => index);
  for (let index = indexes.length - 1; index > 0; index--) {
    const otherIndex = chooseRandomIndex(index + 1, random);
    [indexes[index], indexes[otherIndex]] = [
      indexes[otherIndex],
      indexes[index],
    ];
  }
  return indexes;
}

function chooseRandom<Item>(items: Item[], random: RandomSource): Item {
  return items[chooseRandomIndex(items.length, random)];
}

function chooseRandomIndex(length: number, random: RandomSource): number {
  return Math.floor(random() * length);
}
