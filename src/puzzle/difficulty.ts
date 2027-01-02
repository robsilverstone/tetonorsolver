import { CELL_COUNT, QUICK_CELL_COUNT } from "./puzzle.ts";

/** What the largest number in the grid has to be between. In a puzzle with one big number, this is for the next largest. */
export type SizeTarget = {
  lowest: number;
  highest: number;
};

/**
 * Where the website gets its puzzles from. Easy ones are quick enough to build when they are asked for. The rest were built
 * beforehand, and are either part of the page or downloaded after it.
 */
export type PuzzleSource = "built on request" | "in the page" | "downloaded";

/** What a puzzle of one difficulty has to be like. Each step of solving it has a level from 0 to 8. */
export type Difficulty = {
  name: string;
  /** How many numbers the grid has, and the line too. */
  cellCount: number;
  highestGridNumber: number;
  highestAverageGridNumber: number;
  /** How many of the latest puzzles cannot share any grid numbers with a new one. */
  recentPuzzlesToAvoid: number;
  /** How many numbers the line can start with. Each puzzle has one of these, chosen at random. */
  givenNumberCounts: number[];
  /** Each puzzle without one big number has one of these, chosen at random. */
  sizeTargets: SizeTarget[];
  /** Each puzzle with one big number has one of these, chosen at random. Empty if the difficulty has no such puzzles. */
  bigNumberSizeTargets: SizeTarget[];
  /** How many times larger than the next number down a large grid number can be. */
  largestGap: number;
  /** The share of puzzles where every step is level 0, whatever the other rules about steps say. */
  shareWithOnlyLevel0: number;
  highestLevel: number;
  /** The hardest steps must be at least this hard, starting with the hardest of all. */
  requiredLevels: number[];
  /** How many steps can be this hard or harder. */
  hardSteps: { level: number; most: number };
  /** How many different techniques the steps must use, leaving out those of level 0. */
  fewestTechniques: number;
  mostZeros: number;
  mostZerosAtStart: number;
  /** Whether two grid numbers can start with no possible partner except each other. */
  allowsIsolatedPairs: boolean;
  puzzleSource: PuzzleSource;
};

/** Even a puzzle with no limit of its own keeps to numbers that are comfortable to work with. */
export const HIGHEST_GRID_NUMBER = 499;

/** Each lowest number starts where the last target ends, so that the targets lead to different puzzles. */
const upTo150: SizeTarget = { lowest: 0, highest: 150 };
const upTo250: SizeTarget = { lowest: 151, highest: 250 };
const upTo350: SizeTarget = { lowest: 251, highest: 350 };
const upTo499: SizeTarget = { lowest: 351, highest: HIGHEST_GRID_NUMBER };

/** Sized so that a big number beside these is always over 400, but never over the highest grid number. */
const besideOver400: SizeTarget = { lowest: 286, highest: 356 };

const hardSizeTargets = [upTo150, upTo250, upTo350, upTo499];

const hardBigNumberSizeTargets = [upTo150, upTo250, upTo350, besideOver400];

/** Larger gaps than this look lopsided. */
const LARGEST_BALANCED_GAP = 1.8;

/** Every difficulty that a player can choose, from the easiest to the hardest. */
export const difficulties: Difficulty[] = [
  {
    name: "Quick",
    cellCount: QUICK_CELL_COUNT,
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [1, 2],
    sizeTargets: hardSizeTargets,
    bigNumberSizeTargets: [],
    // With only three products, large gaps are hard to avoid.
    largestGap: Infinity,
    shareWithOnlyLevel0: 1 / 2,
    highestLevel: 1,
    requiredLevels: [1],
    hardSteps: { level: 1, most: Infinity },
    fewestTechniques: 1,
    mostZeros: Infinity,
    mostZerosAtStart: Infinity,
    allowsIsolatedPairs: false,
    puzzleSource: "built on request",
  },
  {
    name: "Easy",
    cellCount: CELL_COUNT,
    highestGridNumber: 130,
    highestAverageGridNumber: 28,
    // Its grid numbers are so small that the builder often has to give up on avoiding even one.
    recentPuzzlesToAvoid: 1,
    givenNumberCounts: [6, 7, 8],
    sizeTargets: [{ lowest: 0, highest: 130 }],
    bigNumberSizeTargets: [],
    largestGap: Infinity,
    shareWithOnlyLevel0: 1 / 2,
    highestLevel: 1,
    requiredLevels: [],
    hardSteps: { level: 1, most: Infinity },
    fewestTechniques: 2,
    mostZeros: 5,
    mostZerosAtStart: Infinity,
    allowsIsolatedPairs: true,
    puzzleSource: "built on request",
  },
  {
    name: "Medium",
    cellCount: CELL_COUNT,
    highestGridNumber: 250,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [5, 6],
    sizeTargets: [upTo150, upTo250],
    // With 250, the big number would have to be over Medium's limit.
    bigNumberSizeTargets: [upTo150],
    largestGap: LARGEST_BALANCED_GAP,
    shareWithOnlyLevel0: 0,
    highestLevel: 3,
    requiredLevels: [3, 2],
    hardSteps: { level: 3, most: 1 },
    fewestTechniques: 4,
    mostZeros: 4,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    puzzleSource: "in the page",
  },
  {
    name: "Difficult",
    cellCount: CELL_COUNT,
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    bigNumberSizeTargets: hardBigNumberSizeTargets,
    largestGap: LARGEST_BALANCED_GAP,
    shareWithOnlyLevel0: 0,
    highestLevel: 4,
    requiredLevels: [4, 3],
    hardSteps: { level: 4, most: 1 },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    puzzleSource: "downloaded",
  },
  {
    name: "Taxing",
    cellCount: CELL_COUNT,
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    bigNumberSizeTargets: hardBigNumberSizeTargets,
    largestGap: LARGEST_BALANCED_GAP,
    shareWithOnlyLevel0: 0,
    highestLevel: 6,
    requiredLevels: [5, 3],
    hardSteps: { level: 5, most: 1 },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    puzzleSource: "downloaded",
  },
  {
    name: "Mind-bending",
    cellCount: CELL_COUNT,
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    bigNumberSizeTargets: hardBigNumberSizeTargets,
    largestGap: LARGEST_BALANCED_GAP,
    shareWithOnlyLevel0: 0,
    highestLevel: 8,
    requiredLevels: [6, 4, 4],
    hardSteps: { level: 6, most: Infinity },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    puzzleSource: "downloaded",
  },
];

/**
 * Measures how far a puzzle is from a difficulty, going by the level of each step and how many different techniques they use.
 * This adds up the levels and techniques that are missing and the steps that there are too many of, so 0 means that the steps
 * are just right.
 */
export function measureDistance(
  levels: number[],
  techniqueCount: number,
  {
    requiredLevels,
    hardSteps,
    fewestTechniques,
    mostZeros,
    mostZerosAtStart,
  }: Difficulty,
): number {
  const hardestFirst = [...levels].sort((first, second) => second - first);
  const missingLevels = requiredLevels.reduce(
    (total, required, index) =>
      total + countExcess(required, hardestFirst[index]),
    0,
  );
  const hardStepCount = levels.filter(
    (level) => level >= hardSteps.level,
  ).length;
  const zeroCount = levels.filter((level) => level === 0).length;
  return (
    missingLevels +
    countExcess(fewestTechniques, techniqueCount) +
    countExcess(hardStepCount, hardSteps.most) +
    countExcess(zeroCount, mostZeros) +
    countExcess(countZerosAtStart(levels), mostZerosAtStart)
  );
}

function countExcess(count: number, most: number): number {
  return Math.max(0, count - most);
}

function countZerosAtStart(levels: number[]): number {
  const firstOtherLevel = levels.findIndex((level) => level > 0);
  return firstOtherLevel === -1 ? levels.length : firstOtherLevel;
}
