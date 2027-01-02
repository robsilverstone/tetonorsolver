import assert from "node:assert/strict";
import { test } from "node:test";
import { hasExactlyOneSolution } from "../../src/puzzle/bruteForceSolver.ts";
import { difficulties } from "../../src/puzzle/difficulty.ts";
import type {
  Difficulty,
  PuzzleSource,
  SizeTarget,
} from "../../src/puzzle/difficulty.ts";
import {
  assertValidPuzzle,
  findGivenNumbers,
  findIsolatedPairs,
} from "../../src/puzzle/puzzle.ts";
import type { Puzzle } from "../../src/puzzle/puzzle.ts";
import { PACKED_LENGTH, unpackPuzzle } from "../../src/puzzle/packedPuzzle.ts";
import { buildPuzzle } from "../../src/puzzle/puzzleBuilder.ts";
import type { RandomSource } from "../../src/puzzle/puzzleBuilder.ts";
import {
  countStagesAtOnce,
  countTechniques,
  findEveryStage,
  listTechniqueNames,
} from "../../src/logic/solvingStage.ts";
import downloadedPuzzles from "../../src/website/solving/downloadedPuzzles.json" with { type: "json" };
import puzzlesInPage from "../../src/website/solving/puzzlesInPage.json" with { type: "json" };
import { createSeededRandom } from "../seededRandom.ts";

const [quick, easy, medium, difficult] = difficulties;

/** What each difficulty promises, written out separately from the builder's own definitions. */
type DifficultyPromise = {
  cellCount: number;
  highestGridNumber: number;
  highestAverage: number;
  /** How many times larger than the next number down a number of 100 or more can be. */
  largestGap: number;
  mostZeros: number;
  mostZerosAtStart: number;
  /** How many different techniques there must be, leaving out level 0. */
  fewestTechniques: number;
  /** Whether two grid numbers can have no partner except each other. */
  allowsIsolatedPairs: boolean;
  /** How many of the latest puzzles a new one shares no grid numbers with. */
  avoidedPuzzles: number;
  /** How many numbers the line can start with. */
  givenNumberCounts: number[];
  /** How many steps there can be at each range of levels. */
  steps: { from: number; to: number; fewest: number; most: number }[];
  /** The harder ones take longer to build. */
  puzzleCount: number;
};

const promises: Record<string, DifficultyPromise> = {
  Quick: {
    cellCount: 6,
    highestGridNumber: 499,
    highestAverage: Infinity,
    largestGap: Infinity,
    mostZeros: 3,
    mostZerosAtStart: 3,
    // Half of them need nothing harder than level 0.
    fewestTechniques: 0,
    allowsIsolatedPairs: false,
    avoidedPuzzles: 2,
    givenNumberCounts: [1, 2],
    steps: [
      { from: 1, to: 1, fewest: 0, most: 3 },
      { from: 2, to: 8, fewest: 0, most: 0 },
    ],
    puzzleCount: 40,
  },
  Easy: {
    cellCount: 16,
    highestGridNumber: 130,
    highestAverage: 28,
    largestGap: Infinity,
    // Half of them need nothing harder than level 0.
    mostZeros: 8,
    mostZerosAtStart: 8,
    fewestTechniques: 0,
    allowsIsolatedPairs: true,
    // It tries to avoid one, but often cannot with numbers this small.
    avoidedPuzzles: 0,
    givenNumberCounts: [6, 7, 8],
    steps: [
      { from: 2, to: 2, fewest: 0, most: 2 },
      { from: 3, to: 8, fewest: 0, most: 0 },
    ],
    puzzleCount: 40,
  },
  Medium: {
    cellCount: 16,
    highestGridNumber: 250,
    highestAverage: Infinity,
    largestGap: 1.8,
    mostZeros: 4,
    mostZerosAtStart: 2,
    fewestTechniques: 4,
    allowsIsolatedPairs: false,
    avoidedPuzzles: 2,
    givenNumberCounts: [5, 6],
    steps: [
      { from: 2, to: 2, fewest: 1, most: 8 },
      { from: 3, to: 3, fewest: 1, most: 1 },
      { from: 4, to: 8, fewest: 0, most: 0 },
    ],
    puzzleCount: 10,
  },
  Difficult: {
    cellCount: 16,
    highestGridNumber: 499,
    highestAverage: Infinity,
    largestGap: 1.8,
    mostZeros: 3,
    mostZerosAtStart: 2,
    fewestTechniques: 4,
    allowsIsolatedPairs: false,
    avoidedPuzzles: 2,
    givenNumberCounts: [3, 4, 5],
    steps: [
      { from: 3, to: 3, fewest: 1, most: 8 },
      { from: 4, to: 4, fewest: 1, most: 1 },
      { from: 5, to: 8, fewest: 0, most: 0 },
    ],
    puzzleCount: 3,
  },
  Taxing: {
    cellCount: 16,
    highestGridNumber: 499,
    highestAverage: Infinity,
    largestGap: 1.8,
    mostZeros: 3,
    mostZerosAtStart: 2,
    fewestTechniques: 4,
    allowsIsolatedPairs: false,
    avoidedPuzzles: 2,
    givenNumberCounts: [3, 4, 5],
    steps: [
      { from: 3, to: 4, fewest: 1, most: 8 },
      { from: 5, to: 6, fewest: 1, most: 1 },
      { from: 7, to: 8, fewest: 0, most: 0 },
    ],
    puzzleCount: 3,
  },
  "Mind-bending": {
    cellCount: 16,
    highestGridNumber: 499,
    highestAverage: Infinity,
    largestGap: 1.8,
    mostZeros: 3,
    mostZerosAtStart: 2,
    fewestTechniques: 4,
    allowsIsolatedPairs: false,
    avoidedPuzzles: 2,
    givenNumberCounts: [3, 4, 5],
    steps: [
      { from: 4, to: 8, fewest: 3, most: 8 },
      { from: 6, to: 8, fewest: 1, most: 8 },
    ],
    puzzleCount: 1,
  },
};

/** Two ordinary grids, for the first puzzle of each difficulty to avoid. */
const earlierGrids = [
  [12, 13, 14, 15, 17, 18, 20, 24, 30, 35, 36, 40, 42, 45, 70, 96],
  [10, 11, 16, 21, 22, 25, 26, 28, 32, 48, 56, 60, 72, 84, 144, 180],
];

function assertKeepsPromise(
  { name }: Difficulty,
  { grid, line }: Puzzle,
): void {
  const promise = promises[name];
  assert.equal(grid.length, promise.cellCount);
  assert.equal(line.length, promise.cellCount);
  assert.ok(Math.min(...grid) >= 6);
  assert.ok(Math.max(...grid) <= promise.highestGridNumber);
  const total = grid.reduce((sum, number) => sum + number, 0);
  assert.ok(total / grid.length <= promise.highestAverage);
  const largestFirst = [...grid].sort((first, second) => second - first);
  for (const [index, next] of largestFirst.slice(1).entries()) {
    const number = largestFirst[index];
    assert.ok(number < 100 || number <= next * promise.largestGap);
  }
  const givenNumberCount = findGivenNumbers(line).length;
  assert.ok(promise.givenNumberCounts.includes(givenNumberCount));

  if (!promise.allowsIsolatedPairs) {
    assert.deepEqual(findIsolatedPairs({ grid, line }), []);
  }

  const stages = findEveryStage({ grid, line });
  assert.ok(stages !== null, "part of it can only be guessed");
  assert.ok(Math.max(...stages.map(countStagesAtOnce)) <= 5);
  assert.ok(
    !listTechniqueNames(stages).includes("Eight sums and eight products"),
  );

  const levels = stages.map(({ level }) => level);
  const description = `${name}: ${levels.join(" ")}`;
  const countLevels = (from: number, to: number) =>
    levels.filter((level) => from <= level && level <= to).length;
  assert.ok(countLevels(0, 0) <= promise.mostZeros, description);
  assert.ok(
    promise.mostZerosAtStart >= levels.length ||
      levels.slice(0, promise.mostZerosAtStart + 1).some((level) => level > 0),
    description,
  );
  assert.ok(countTechniques(stages) >= promise.fewestTechniques, description);
  for (const { from, to, fewest, most } of promise.steps) {
    const count = countLevels(from, to);
    assert.ok(fewest <= count && count <= most, description);
  }
}

for (const difficulty of difficulties) {
  test(`builds ${difficulty.name} puzzles that keep their promises`, () => {
    const { puzzleCount, avoidedPuzzles } = promises[difficulty.name];
    // Starting again with seed 1, 2, 3 and so on would always choose the first line count, because they all start near 0.
    const random = createSeededRandom(1);
    let recentGrids = earlierGrids;
    for (let count = 1; count <= puzzleCount; count++) {
      const puzzle = buildPuzzle({ difficulty, recentGrids, random });
      assertKeepsPromise(difficulty, puzzle);
      const avoidedNumbers = recentGrids.slice(0, avoidedPuzzles).flat();
      const sharedNumbers = puzzle.grid.filter((number) =>
        avoidedNumbers.includes(number),
      );
      assert.deepEqual(sharedNumbers, []);
      recentGrids = [puzzle.grid, ...recentGrids];
    }
  });

  if (difficulty.puzzleSource !== "built on request") {
    test(`the stored ${difficulty.name} puzzles keep their promises`, () => {
      const packedPuzzles = listStoredPuzzles(difficulty);
      assert.equal(new Set(packedPuzzles).size, packedPuzzles.length);
      for (const packedPuzzle of packedPuzzles) {
        const puzzle = unpackPuzzle(packedPuzzle);
        assertValidPuzzle(puzzle);
        assert.ok(hasExactlyOneSolution(puzzle));
        assertKeepsPromise(difficulty, puzzle);
      }
    });
  }
}

function listStoredPuzzles({ name }: Difficulty): string[] {
  const storedPuzzles: Record<string, string> = {
    ...puzzlesInPage,
    ...downloadedPuzzles,
  };
  const joinedPuzzles = storedPuzzles[name];
  assert.equal(joinedPuzzles.length % PACKED_LENGTH, 0);
  return Array.from(
    { length: joinedPuzzles.length / PACKED_LENGTH },
    (_, index) =>
      joinedPuzzles.slice(index * PACKED_LENGTH, (index + 1) * PACKED_LENGTH),
  );
}

test("each file has puzzles for the difficulties that use it, and no others", () => {
  const listNames = (source: PuzzleSource) =>
    difficulties
      .filter(({ puzzleSource }) => puzzleSource === source)
      .map(({ name }) => name);
  assert.deepEqual(Object.keys(puzzlesInPage), listNames("in the page"));
  assert.deepEqual(Object.keys(downloadedPuzzles), listNames("downloaded"));
});

test("builds valid puzzles with the requested number of blanks", () => {
  const random = createSeededRandom(1);
  for (const blankCount of [0, 4, 8, 12, 15]) {
    const puzzle = buildPuzzle({ difficulty: easy, blankCount, random });
    assertValidPuzzle(puzzle);
    assert.equal(hasExactlyOneSolution(puzzle), true);
    assert.equal(
      puzzle.line.filter((entry) => entry === null).length,
      blankCount,
    );
  }
});

test("varies how many numbers the line starts with", () => {
  for (const { name, givenNumberCounts } of difficulties) {
    assert.deepEqual(givenNumberCounts, promises[name].givenNumberCounts);
  }
  const random = createSeededRandom(1);
  const countsBuilt = Array.from({ length: 30 }, () => {
    const { line } = buildPuzzle({ difficulty: easy, random });
    return findGivenNumbers(line).length;
  });
  assert.deepEqual([...new Set(countsBuilt)].sort(), [6, 7, 8]);
});

for (const difficulty of [quick, easy]) {
  test(`about half of ${difficulty.name} puzzles only need level 0`, () => {
    const random = createSeededRandom(1);
    const puzzles = Array.from({ length: 60 }, () =>
      buildPuzzle({ difficulty, random }),
    );
    const simplest = puzzles.filter((puzzle) =>
      findEveryStage(puzzle)!.every(({ level }) => level === 0),
    );
    assert.ok(
      18 <= simplest.length && simplest.length <= 42,
      String(simplest.length),
    );
  });
}

test("a big number beside the largest sizes is from 400 to 499", () => {
  const besideOver400 = difficult.bigNumberSizeTargets.at(-1)!;
  const random = createSeededRandom(1);
  const grids = Array.from({ length: 60 }, () =>
    buildGridOfAnySteps(
      { ...difficult, bigNumberSizeTargets: [besideOver400] },
      random,
    ),
  );
  const gridsWithBigNumber = grids.filter(
    ([largest, secondLargest]) =>
      largest >= secondLargest * 1.4 && secondLargest >= 286,
  );
  assert.ok(gridsWithBigNumber.length > 0);
  for (const [largest] of gridsWithBigNumber) {
    assert.ok(400 <= largest && largest <= 499);
  }
});

test("about half of puzzles repeat a grid number", () => {
  const puzzles = Array.from({ length: 90 }, (_, index) =>
    buildPuzzle({
      difficulty: easy,
      blankCount: 12,
      random: createSeededRandom(index + 1),
    }),
  );
  const repeatCount = puzzles.filter(
    ({ grid }) => new Set(grid).size < grid.length,
  ).length;
  assert.ok(33 <= repeatCount && repeatCount <= 57, String(repeatCount));
});

test("avoids fewer puzzles if it cannot avoid them all", () => {
  const upTo250 = medium.sizeTargets[1];
  const latestGrid = [30, 32, 36, 40];
  // Without any of these, no puzzle could have a number as large as this one needs.
  const everyLargeNumber = Array.from(
    { length: 206 },
    (_, index) => index + 45,
  );
  const { grid } = buildPuzzle({
    difficulty: {
      ...medium,
      sizeTargets: [upTo250],
      bigNumberSizeTargets: [],
    },
    blankCount: 12,
    recentGrids: [latestGrid, everyLargeNumber],
    random: createSeededRandom(1),
  });
  assert.ok(grid.some((number) => everyLargeNumber.includes(number)));
  assert.ok(!grid.some((number) => latestGrid.includes(number)));
});

/** For Difficult and up. */
const hardSizeRanges = {
  usual: [
    [0, 150],
    [151, 250],
    [251, 350],
    [351, 499],
  ],
  besideBig: [
    [0, 150],
    [151, 250],
    [251, 350],
    [286, 356],
  ],
};

/** The lowest and highest that the largest number can be, written out separately from the builder's own definitions. */
const sizeRanges: Record<string, { usual: number[][]; besideBig: number[][] }> =
  {
    Quick: { usual: hardSizeRanges.usual, besideBig: [] },
    Easy: { usual: [[0, 130]], besideBig: [] },
    Medium: {
      usual: [
        [0, 150],
        [151, 250],
      ],
      besideBig: [[0, 150]],
    },
  };

test("each difficulty has the right sizes of puzzle", () => {
  for (const difficulty of difficulties) {
    const { usual, besideBig } = sizeRanges[difficulty.name] ?? hardSizeRanges;
    const listRanges = (targets: SizeTarget[]) =>
      targets.map(({ lowest, highest }) => [lowest, highest]);
    assert.deepEqual(listRanges(difficulty.sizeTargets), usual);
    assert.deepEqual(listRanges(difficulty.bigNumberSizeTargets), besideBig);
  }
});

/** Only the sizes matter here, so this leaves out the rules about steps, which take much longer to meet. */
function buildGridOfAnySteps(
  difficulty: Difficulty,
  random: RandomSource,
): number[] {
  const { grid } = buildPuzzle({
    difficulty: {
      ...difficulty,
      highestLevel: 8,
      requiredLevels: [],
      hardSteps: { level: 8, most: 8 },
      fewestTechniques: 0,
      mostZeros: 8,
      mostZerosAtStart: 8,
      allowsIsolatedPairs: true,
    },
    blankCount: 8,
    random,
  });
  return grid.sort((first, second) => second - first);
}

test("a puzzle meets the size target that it is given", () => {
  const random = createSeededRandom(1);
  for (const sizeTarget of difficult.sizeTargets) {
    for (let count = 0; count < 5; count++) {
      const [largest] = buildGridOfAnySteps(
        { ...difficult, sizeTargets: [sizeTarget], bigNumberSizeTargets: [] },
        random,
      );
      assert.ok(sizeTarget.lowest <= largest);
      assert.ok(largest <= sizeTarget.highest);
    }
  }
});

test("about a third of puzzles have one big number above the target", () => {
  const [upTo150] = difficult.sizeTargets;
  const random = createSeededRandom(1);
  const grids = Array.from({ length: 90 }, () =>
    buildGridOfAnySteps(
      {
        ...difficult,
        sizeTargets: [upTo150],
        bigNumberSizeTargets: [upTo150],
      },
      random,
    ),
  );
  const gridsWithBigNumber = grids.filter(([largest]) => largest > 150);
  for (const [largest, secondLargest] of gridsWithBigNumber) {
    assert.ok(largest >= 175);
    assert.ok(secondLargest <= 150);
    assert.ok(largest >= secondLargest * 1.4);
    assert.ok(largest <= secondLargest * 1.8);
  }
  const count = gridsWithBigNumber.length;
  assert.ok(18 <= count && count <= 42, String(count));
});

test("rejects too many blanks for a quick puzzle", () => {
  assert.throws(
    () => buildPuzzle({ difficulty: quick, blankCount: 7 }),
    /from 0 to 6/,
  );
});

test("rejects a number of blanks that makes no sense", () => {
  for (const blankCount of [17, -1, 2.5]) {
    assert.throws(
      () => buildPuzzle({ difficulty: easy, blankCount }),
      /number of blanks/,
    );
  }
});
