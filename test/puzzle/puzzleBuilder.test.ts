import assert from "node:assert/strict";
import { test } from "node:test";
import { hasExactlyOneSolution } from "../../src/puzzle/bruteForceSolver.ts";
import { difficulties } from "../../src/puzzle/difficulty.ts";
import type { Difficulty } from "../../src/puzzle/difficulty.ts";
import {
  assertValidPuzzle,
  findGivenNumbers,
  findIsolatedPairs,
} from "../../src/puzzle/puzzle.ts";
import type { Puzzle } from "../../src/puzzle/puzzle.ts";
import { buildPuzzle } from "../../src/puzzle/puzzleBuilder.ts";
import {
  countStagesAtOnce,
  countTechniques,
  findEveryStage,
  listTechniqueNames,
} from "../../src/logic/solvingStage.ts";
import { chooseCachedPuzzle } from "../../src/website/solving/cachedPuzzles.ts";
import type { PuzzleCache } from "../../src/website/solving/cachedPuzzles.ts";
import puzzleCache from "../../src/website/solving/puzzleCache.json" with { type: "json" };
import { createSeededRandom } from "../seededRandom.ts";

const [easy] = difficulties;

/** What each difficulty promises, written out separately from the builder's own definitions. */
type DifficultyPromise = {
  highestGridNumber: number;
  highestAverage: number;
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
  Easy: {
    highestGridNumber: 130,
    highestAverage: 28,
    mostZeros: 5,
    mostZerosAtStart: 8,
    fewestTechniques: 2,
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
    highestGridNumber: 250,
    highestAverage: Infinity,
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
    highestGridNumber: 500,
    highestAverage: Infinity,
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
    highestGridNumber: 500,
    highestAverage: Infinity,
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
    highestGridNumber: 500,
    highestAverage: Infinity,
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
  assert.ok(Math.min(...grid) >= 6);
  assert.ok(Math.max(...grid) <= promise.highestGridNumber);
  const total = grid.reduce((sum, number) => sum + number, 0);
  assert.ok(total / grid.length <= promise.highestAverage);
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

  test.skip(`the 100 stored ${difficulty.name} puzzles keep their promises`, () => {
    const { puzzles } = (puzzleCache as PuzzleCache)[difficulty.name];
    assert.equal(new Set(puzzles.map((each) => String(each.grid))).size, 100);
    for (const puzzle of puzzles) {
      assertValidPuzzle(puzzle);
      assert.ok(hasExactlyOneSolution(puzzle));
      assertKeepsPromise(difficulty, puzzle);
    }
  });
}

test.skip("there are stored puzzles for each difficulty, and no others", () => {
  assert.deepEqual(
    Object.keys(puzzleCache),
    difficulties.map(({ name }) => name),
  );
});

test.skip("the website picks a stored puzzle of the right difficulty", () => {
  for (const difficulty of difficulties) {
    const { puzzles } = (puzzleCache as PuzzleCache)[difficulty.name];
    assert.ok(puzzles.includes(chooseCachedPuzzle(difficulty)));
  }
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
  const medium = difficulties[1];
  const [highAverage] = medium.sizeTargets;
  const latestGrid = [30, 32, 36, 40];
  // Without any of these, no puzzle could have an average as high as this one needs.
  const everyLargeNumber = Array.from(
    { length: 206 },
    (_, index) => index + 45,
  );
  const { grid } = buildPuzzle({
    difficulty: { ...medium, sizeTargets: [highAverage] },
    blankCount: 12,
    recentGrids: [latestGrid, everyLargeNumber],
    random: createSeededRandom(1),
  });
  assert.ok(grid.some((number) => everyLargeNumber.includes(number)));
  assert.ok(!grid.some((number) => latestGrid.includes(number)));
});

/** The high average that some puzzles have, written out separately from the builder's own definitions. */
const highAverages: Record<string, number> = {
  Medium: 45,
  Difficult: 60,
  Taxing: 60,
  "Mind-bending": 60,
};

test("Easy has no size target", () => {
  assert.deepEqual(easy.sizeTargets, [{ lowestAverageGridNumber: 0 }]);
});

test("harder puzzles aim for a high average or have no target", () => {
  for (const difficulty of difficulties.slice(1)) {
    assert.deepEqual(difficulty.sizeTargets, [
      { lowestAverageGridNumber: highAverages[difficulty.name] },
      { lowestAverageGridNumber: 0 },
    ]);
  }
});

test("a puzzle meets the size target that it is given", () => {
  const medium = difficulties[1];
  const [highAverage] = medium.sizeTargets;
  for (const seed of [1, 2, 3, 4, 5]) {
    const { grid } = buildPuzzle({
      difficulty: { ...medium, sizeTargets: [highAverage] },
      blankCount: 12,
      random: createSeededRandom(seed),
    });
    const total = grid.reduce((sum, number) => sum + number, 0);
    assert.ok(total / grid.length >= 45);
  }
});

test("rejects a number of blanks that makes no sense", () => {
  for (const blankCount of [17, -1, 2.5]) {
    assert.throws(
      () => buildPuzzle({ difficulty: easy, blankCount }),
      /number of blanks/,
    );
  }
});
