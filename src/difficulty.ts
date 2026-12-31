/** How large the numbers in the grid have to be. */
export type SizeTarget = {
  /** The largest grid numbers must be at least this large, starting with the largest of all. */
  requiredGridNumbers: number[];
  lowestAverageGridNumber: number;
};

/** What a puzzle of one difficulty has to be like. Each step of solving it has a level from 0 to 8. */
export type Difficulty = {
  name: string;
  highestGridNumber: number;
  highestAverageGridNumber: number;
  /** How many of the latest puzzles cannot share any grid numbers with a new one. */
  recentPuzzlesToAvoid: number;
  /** How many numbers the line can start with. Each puzzle has one of these, chosen at random. */
  givenNumberCounts: number[];
  /** Each puzzle aims for one of these, chosen at random. */
  sizeTargets: SizeTarget[];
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
  isSlowToFind: boolean;
};

/** Even a puzzle with no limit of its own keeps to numbers that are comfortable to work with. */
const HIGHEST_GRID_NUMBER = 500;

const noSizeTarget: SizeTarget = {
  requiredGridNumbers: [],
  lowestAverageGridNumber: 0,
};

/** Larger numbers make the arithmetic as interesting as the logic. */
const mediumSizeTargets: SizeTarget[] = [
  { ...noSizeTarget, requiredGridNumbers: [200, 175, 150] },
  { ...noSizeTarget, lowestAverageGridNumber: 45 },
  noSizeTarget,
];
const hardSizeTargets: SizeTarget[] = [
  { ...noSizeTarget, requiredGridNumbers: [240, 240, 201] },
  { ...noSizeTarget, lowestAverageGridNumber: 60 },
  noSizeTarget,
];

/** Every difficulty that a player can choose, from the easiest to the hardest. */
export const difficulties: Difficulty[] = [
  {
    name: "Easy",
    highestGridNumber: 130,
    highestAverageGridNumber: 28,
    // Its grid numbers are so small that the builder often has to give up on avoiding even one.
    recentPuzzlesToAvoid: 1,
    givenNumberCounts: [6, 7, 8],
    sizeTargets: [noSizeTarget],
    highestLevel: 2,
    requiredLevels: [],
    hardSteps: { level: 2, most: 2 },
    fewestTechniques: 2,
    mostZeros: 5,
    mostZerosAtStart: Infinity,
    allowsIsolatedPairs: true,
    isSlowToFind: false,
  },
  {
    name: "Medium",
    highestGridNumber: 250,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [5, 6],
    sizeTargets: mediumSizeTargets,
    highestLevel: 3,
    requiredLevels: [3, 2],
    hardSteps: { level: 3, most: 1 },
    fewestTechniques: 4,
    mostZeros: 4,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    isSlowToFind: false,
  },
  {
    name: "Difficult",
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    highestLevel: 4,
    requiredLevels: [4, 3],
    hardSteps: { level: 4, most: 1 },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    isSlowToFind: false,
  },
  {
    name: "Taxing",
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    highestLevel: 6,
    requiredLevels: [5, 3],
    hardSteps: { level: 5, most: 1 },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    isSlowToFind: true,
  },
  {
    name: "Mind-bending",
    highestGridNumber: HIGHEST_GRID_NUMBER,
    highestAverageGridNumber: Infinity,
    recentPuzzlesToAvoid: 2,
    givenNumberCounts: [3, 4, 5],
    sizeTargets: hardSizeTargets,
    highestLevel: 8,
    requiredLevels: [6, 4, 4],
    hardSteps: { level: 6, most: Infinity },
    fewestTechniques: 4,
    mostZeros: 3,
    mostZerosAtStart: 2,
    allowsIsolatedPairs: false,
    isSlowToFind: true,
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
