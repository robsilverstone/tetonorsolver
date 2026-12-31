import assert from "node:assert/strict";
import { test } from "node:test";
import { findLineNeeds } from "../../src/logic/lineNeeds.ts";
import { haveSameNumbers, includesPair } from "../../src/puzzle/puzzle.ts";
import type { LineEntry, NumberPair, Puzzle } from "../../src/puzzle/puzzle.ts";
import {
  createInitialState,
  placePair,
  updateLine,
} from "../../src/logic/solverState.ts";
import type { SolverState } from "../../src/logic/solverState.ts";
import {
  findEveryElimination,
  findEveryStage,
  finishStage,
} from "../../src/logic/solvingStage.ts";
import {
  difficultyTable,
  eliminatingTechniques,
} from "../../src/logic/techniques/allTechniques.ts";
import { createChain } from "../../src/logic/techniques/chain.ts";
import { createClosedGroup } from "../../src/logic/techniques/closedGroup.ts";
import { createColouring } from "../../src/logic/techniques/colouring.ts";
import { createCountingBlanks } from "../../src/logic/techniques/countingBlanks.ts";
import { createEightSumsEightProducts } from "../../src/logic/techniques/eightSumsEightProducts.ts";
import { createLoop } from "../../src/logic/techniques/loop.ts";
import { createNoRoomAcrossSeveralGaps } from "../../src/logic/techniques/noRoomAcrossSeveralGaps.ts";
import { createOddGroup } from "../../src/logic/techniques/oddGroup.ts";
import { findPairForGridNumber } from "../../src/logic/techniques/onlyPairForGridNumber.ts";
import {
  findCertainPlacings,
  findPairForSubject,
  placingRatings,
  ratePlacing,
} from "../../src/logic/techniques/placing.ts";
import { combineLevels } from "../../src/logic/techniques/technique.ts";
import type {
  SizeRange,
  Subject,
  Technique,
} from "../../src/logic/techniques/technique.ts";
import { createTwoGridNumbersTogether } from "../../src/logic/techniques/twoGridNumbersTogether.ts";
import { techniquePuzzles } from "../../src/website/devPuzzles/devPuzzles.ts";

/** These tests are about what each technique finds, so the level makes no difference. */
const anyLevel = 1;
const anySize: SizeRange = { fewest: 0, most: Infinity };

const oneStepAhead = createPlainChain(0);
const countingBlanks = createCountingBlanks({
  name: "Counting blanks",
  level: anyLevel,
  otherNumbers: anySize,
});
const colouring = createColouring({
  name: "Colouring",
  level: anyLevel,
  colouredPairs: anySize,
});
const loop = createLoop({
  name: "Loop",
  level: anyLevel,
  gridNumbers: anySize,
});

function createPlainChain(forcedPairCount: number): Technique {
  return createChain({
    name: "Chain",
    level: anyLevel,
    forcedPairs: { fewest: forcedPairCount, most: forcedPairCount },
    countsBlanks: false,
    helper: null,
  });
}

/** Lists what a technique rules out. These grids are cut down to the few numbers that each technique needs. */
function findRuledOut(
  technique: Technique,
  grid: number[],
  line: LineEntry[],
): string[] {
  return listRuledOut(technique, createInitialState({ grid, line }));
}

function listRuledOut(technique: Technique, state: SolverState): string[] {
  const deductions = [...technique.findDeductions(state)];
  const names = deductions.flatMap(({ eliminated }) => nameEach(eliminated));
  return [...new Set(names)].sort();
}

/** Finds the pair that part of the puzzle has to use, and how it can be spotted. */
function describePlacing(state: SolverState, subject: Subject) {
  const placing = findPairForSubject(state, subject)!;
  const [pair] = nameEach(placing.placed);
  return { pair, rating: ratePlacing(state, placing).name };
}

function explainFirstPair(technique: Technique, state: SolverState): string[] {
  const [{ explain, eliminated }] = technique.findDeductions(state);
  return explain(eliminated[0]);
}

function explainPlacing(state: SolverState, gridNumber: number): string[] {
  const { explain, placed } = findPairForGridNumber(state, gridNumber)!;
  return explain(placed[0]);
}

function placeNumbers(
  puzzle: Puzzle,
  smaller: number,
  larger: number,
): SolverState {
  const state = createInitialState(puzzle);
  return placePair(
    state,
    state.candidates.find((candidate) =>
      haveSameNumbers(candidate, { smaller, larger }),
    )!,
  );
}

function nameEach(pairs: NumberPair[]): string[] {
  return pairs.map(({ smaller, larger }) => `${smaller},${larger}`);
}

function blanks(count: number): null[] {
  return Array(count).fill(null);
}

test("only pairs with room in the line are considered", () => {
  const { candidates } = createInitialState({
    grid: [10, 24, 25],
    line: [4, 6],
  });
  assert.deepEqual(nameEach(candidates), ["4,6"]);
});

test("no room across several gaps rules out what is not plain to see", () => {
  // Another 7 could go either side of the given 7. Only counting both gaps shows that there is not room for two more.
  const state = placeNumbers(
    { grid: [14, 49, 14, 49], line: [null, 7, null, 9] },
    7,
    7,
  );
  assert.deepEqual(nameEach(updateLine(state).candidates), ["7,7"]);
  const technique = createNoRoomAcrossSeveralGaps(anyLevel);
  assert.deepEqual(listRuledOut(technique, state), ["7,7"]);
});

test("a grid number can only ever have had one partner", () => {
  const state = createInitialState({ grid: [10, 24], line: blanks(2) });
  assert.deepEqual(describePlacing(state, { gridNumber: 10 }), {
    pair: "4,6",
    rating: "Only pair for a grid number: only ever one partner",
  });
});

test("a grid number can have one partner left after the rest are taken", () => {
  const state = placeNumbers(
    { grid: [16, 19, 48, 60], line: blanks(4) },
    3,
    16,
  );
  assert.deepEqual(describePlacing(state, { gridNumber: 16 }), {
    pair: "6,10",
    rating: "Only pair for a grid number: the rest are ruled out",
  });
});

test("a grid number can have one partner left that fits the line", () => {
  // 2 and 6 fill both blanks, which leaves nowhere for 14.
  const state = updateLine(
    placeNumbers(
      { grid: [8, 12, 15, 14, 16], line: [1, null, null, 15] },
      2,
      6,
    ),
  );
  assert.deepEqual(describePlacing(state, { gridNumber: 15 }), {
    pair: "1,15",
    rating: "Bottom strip fit: the rest visibly don't fit",
  });
});

test("a repeated grid number can need every partner it has", () => {
  // 16 appears twice, and 48 and 60 are its only partners, so both pairs are needed.
  const state = createInitialState({
    grid: [16, 16, 48, 60],
    line: blanks(4),
  });
  assert.deepEqual(describePlacing(state, { gridNumber: 16 }), {
    pair: "4,12",
    rating: "Only pair for a grid number: repeated number",
  });
});

test("a line number can have only one pair that uses it", () => {
  const state = createInitialState({
    grid: [10, 24, 25, 21],
    line: [4, ...blanks(3)],
  });
  const [need] = findLineNeeds(state);
  assert.deepEqual(describePlacing(state, need), {
    pair: "4,6",
    rating: "Only pair for a bottom strip number",
  });
});

test("a blank can have only one pair that fills it", () => {
  // Nothing but 3 and 7 has a number between 7 and 20.
  const state = createInitialState({
    grid: [10, 24, 25, 21],
    line: [null, null, 7, null, 20],
  });
  const blank = findLineNeeds(state).find(({ blankCount }) => blankCount === 1);
  assert.deepEqual(describePlacing(state, blank!), {
    pair: "3,7",
    rating: "Only pair for a blank",
  });
});

test("the easiest certain pair to spot comes first", () => {
  const state = createInitialState({
    grid: [10, 24, 25, 21],
    line: [4, ...blanks(3)],
  });
  const ratings = findCertainPlacings(state).map((placing) =>
    placingRatings.indexOf(ratePlacing(state, placing)),
  );
  assert.ok(ratings.length > 1);
  assert.deepEqual(
    ratings,
    [...ratings].sort((first, second) => first - second),
  );
});

test("eight sums and eight products", () => {
  // The eight large numbers can only be products, so 28 cannot be the product of 1 and 28.
  const sums = [30, 28, 29, 33, 34, 35, 37, 38];
  const products = [200, 192, 210, 260, 280, 300, 330, 352];
  const ruledOut = findRuledOut(
    createEightSumsEightProducts(anyLevel),
    [...sums, ...products],
    blanks(16),
  );
  assert.ok(ruledOut.includes("1,28"));
});

test("closed group reserves the partners of a group", () => {
  // 16 and 19 can only be partnered by 48 and 60, so 26 cannot use 48.
  const grid = [16, 19, 48, 60, 26, 120];
  assert.deepEqual(
    findRuledOut(createClosedGroup(2, anyLevel), grid, blanks(6)),
    ["2,24"],
  );
});

test("one step ahead rules out a pair that strands another number", () => {
  // 19 can only use 48, so 26 cannot.
  assert.deepEqual(findRuledOut(oneStepAhead, [26, 48, 120, 19], blanks(4)), [
    "2,24",
  ]);
});

test("one step ahead rules out a pair that uses a claimed line number", () => {
  // Both pairs for 52 need the only number below 14, so no other pair can use it.
  const ruledOut = findRuledOut(
    oneStepAhead,
    [52, 28, 192, 38, 336],
    [null, 14, 24, 26, 32, 48],
  );
  assert.ok(ruledOut.includes("6,32"));
});

test("one step ahead leaves out anything that takes counting", () => {
  // Four numbers are needed from 9 to 12, and 3 and 33 would leave only three.
  const puzzle = techniquePuzzles.find(
    ({ name }) => name === "One step ahead: several blanks can't be filled",
  )!;
  const state = createInitialState(puzzle);
  const withCounting = eliminatingTechniques.find(
    ({ name }) => name === puzzle.name,
  )!;
  assert.ok(listRuledOut(withCounting, state).includes("3,33"));
  assert.ok(!listRuledOut(oneStepAhead, state).includes("3,33"));
});

test("odd group rules out a pair that cuts off an odd number of cells", () => {
  // If 26 used 48, then 16, 19 and 60 would be left to pair up among themselves.
  const grid = [26, 48, 120, 22, 16, 19, 60];
  const isRuledOutWhenItLeaves = (size: number) =>
    findRuledOut(createOddGroup(size, anyLevel), grid, blanks(7)).includes(
      "2,24",
    );
  assert.equal(isRuledOutWhenItLeaves(3), true);
  assert.equal(isRuledOutWhenItLeaves(5), false);
});

test("loop rules out whichever half does not fit the line", () => {
  // Every pair has room by itself. The first line has room for 3, 6, 10 and 16, and the second for 4, 4, 12 and 15.
  const grid = [16, 48, 19, 60];
  assert.deepEqual(findRuledOut(loop, grid, [3, null, null, 16]), [
    "4,12",
    "4,15",
  ]);
  assert.deepEqual(findRuledOut(loop, grid, [null, null, 12, null]), [
    "3,16",
    "6,10",
  ]);
});

test("a loop has to be the right size", () => {
  const loopOf6 = createLoop({
    name: "Loop of 6",
    level: anyLevel,
    gridNumbers: { fewest: 6, most: 6 },
  });
  const line = [3, null, null, 16];
  assert.deepEqual(findRuledOut(loopOf6, [16, 48, 19, 60], line), []);
});

/** Each of these comes to a loop of 6, 8 or 10 grid numbers. */
const puzzlesWithLongLoops: Puzzle[] = [
  {
    grid: [21, 152, 42, 22, 117, 23, 34, 15, 35, 208, 24, 56, 36, 110, 27, 140],
    line: [null, 1, null, 7, 8, ...blanks(11)],
  },
  {
    grid: [30, 15, 126, 23, 50, 19, 99, 108, 21, 20, 17, 60, 11, 78, 12, 27],
    line: [
      null,
      5,
      null,
      5,
      ...blanks(2),
      9,
      9,
      null,
      9,
      null,
      11,
      null,
      12,
      ...blanks(2),
    ],
  },
  {
    grid: [144, 18, 25, 44, 10, 28, 34, 16, 96, 10, 288, 22, 120, 24, 72, 9],
    line: [
      ...blanks(3),
      4,
      ...blanks(2),
      6,
      ...blanks(4),
      16,
      18,
      ...blanks(3),
    ],
  },
];

test("simpler techniques rule out whatever a loop of 6 or more would", () => {
  const longLoop = createLoop({
    name: "Long loop",
    level: anyLevel,
    gridNumbers: { fewest: 6, most: Infinity },
  });
  for (const puzzle of puzzlesWithLongLoops) {
    let state = createInitialState(puzzle);
    let loopPairCount = 0;
    for (const stage of findEveryStage(puzzle)!) {
      const eliminations = findEveryElimination(state).filter(
        ({ deduction: { contradiction } }) =>
          contradiction === undefined || contradiction.links.length === 0,
      );
      const eliminated = eliminations.flatMap(
        ({ deduction }) => deduction.eliminated,
      );
      for (const deduction of longLoop.findDeductions(state)) {
        for (const pair of deduction.eliminated) {
          loopPairCount++;
          assert.ok(includesPair(eliminated, pair));
        }
      }
      state = finishStage(state, stage);
    }
    assert.ok(loopPairCount > 0);
  }
});

test("two grid numbers together rule out a pair that clashes either way", () => {
  assert.deepEqual(
    findRuledOut(
      createTwoGridNumbersTogether(anyLevel),
      [16, 19, 48, 60, 26, 120],
      blanks(6),
    ),
    ["2,24"],
  );
});

test("closed group finds groups of four", () => {
  // 140, 22, 90 and 162 can only be partnered by 33, 72, 27 and 23, so 27 cannot use 72.
  const grid = [33, 140, 22, 72, 23, 90, 27, 162];
  assert.deepEqual(
    findRuledOut(createClosedGroup(4, anyLevel), grid, blanks(8)),
    ["3,24"],
  );
  assert.deepEqual(
    findRuledOut(createClosedGroup(3, anyLevel), grid, blanks(8)),
    [],
  );
});

test("counting blanks rules out a pair when other sums need the room", () => {
  // 16 and 19 each need one of the two blanks below 10, so 41 cannot be 5 and 36.
  const ruledOut = findRuledOut(
    countingBlanks,
    [16, 19, 48, 60, 41, 180, 420],
    [null, null, 10, ...blanks(5)],
  );
  assert.ok(ruledOut.includes("5,36"));
});

test("counting blanks allows for a blank between two equal numbers", () => {
  // The line holds three 4s, which is just enough for 13, 15 and 17.
  const ruledOut = findRuledOut(
    countingBlanks,
    [13, 36, 15, 44, 17, 52],
    [4, null, 4, 9, 11, 13],
  );
  assert.deepEqual(ruledOut, []);
});

test("colouring rules out a colour that leads to a dead end", () => {
  // Either 4,12 and 4,15 are used, or 6,10 and 3,16. The line has no room for the first way.
  assert.deepEqual(
    findRuledOut(colouring, [16, 48, 19, 60], [3, null, null, 16]),
    ["4,12", "4,15"],
  );
});

test("colouring rules out a pair that clashes with both colours", () => {
  // 16 and 19 use up 48 and 60 whichever way round they go, so 26 cannot use 48. It has three pairs to
  // choose from, so it is not coloured itself.
  assert.deepEqual(
    findRuledOut(colouring, [16, 19, 48, 60, 26, 120, 168], blanks(6)),
    ["2,24"],
  );
});

test("colouring needs exactly one of the two pairs to be used", () => {
  // Both pairs for the given 4 could be used, because the blank could be another 4.
  assert.deepEqual(
    findRuledOut(colouring, [10, 24, 13, 36], [4, null, 6, 9]),
    [],
  );
});

test("each chain only covers what needs all of its forced pairs", () => {
  // If 26 used 48, then 16 would need 60, leaving nothing for 32. If 32 used 60, it would take one pair more.
  const grid = [26, 48, 120, 16, 60, 32, 22];
  const countForcedPairs = (pair: string) =>
    [0, 1, 2, 3].filter((forcedPairCount) =>
      findRuledOut(createPlainChain(forcedPairCount), grid, blanks(7)).includes(
        pair,
      ),
    );
  assert.deepEqual(countForcedPairs("6,10"), [0]);
  assert.deepEqual(countForcedPairs("2,24"), [1]);
  assert.deepEqual(countForcedPairs("2,30"), [2]);
});

test("a chain can use a technique to reach a dead end sooner", () => {
  // Using 2 and 6 leaves nothing for 16, but only after counting the blanks from 8 upwards.
  const grid = [24, 80, 8, 16, 14, 48, 18, 32, 13, 12];
  const line = [null, 2, ...blanks(4), 8, ...blanks(3)];
  const helpedChain = createChain({
    name: "Chain",
    level: anyLevel,
    forcedPairs: { fewest: 0, most: 0 },
    countsBlanks: false,
    helper: countingBlanks,
  });
  assert.ok(!findRuledOut(oneStepAhead, grid, line).includes("2,6"));
  assert.ok(findRuledOut(helpedChain, grid, line).includes("2,6"));
});

test("each extra technique makes a step one level harder, up to 8", () => {
  assert.equal(combineLevels([2]), 2);
  assert.equal(combineLevels([2, 2]), 3);
  assert.equal(combineLevels([2, 4, 3]), 6);
  assert.equal(combineLevels([8, 7]), 8);
});

test("techniques are listed from the easiest to the hardest", () => {
  for (const ratings of [difficultyTable, eliminatingTechniques]) {
    const levels = ratings.map(({ level }) => level);
    assert.deepEqual(
      levels,
      [...levels].sort((first, second) => first - second),
    );
  }
});

test("explanations count only the unsolved copies of a grid number", () => {
  // 16 is in the grid three times. Once 4 and 12 is placed, the other two need both remaining pairs.
  const startingState = createInitialState({
    grid: [16, 48, 16, 16, 60, 55],
    line: blanks(6),
  });
  const state = placePair(startingState, startingState.candidates[0]);
  assert.deepEqual(explainPlacing(state, 16), [
    "There are two 16s from the grid left to pair up, and exactly two " +
      "partners left for them: " +
      "60 (6 and 10) and 55 (5 and 11).",
    "So both of those partners are needed.",
  ]);
});

test("an explanation counts a repeated partner more than once", () => {
  // 7 is in the grid twice, so it can partner two of the three 10s.
  const state = createInitialState({
    grid: [10, 10, 10, 7, 7, 9],
    line: blanks(6),
  });
  assert.deepEqual(explainPlacing(state, 10), [
    "There are three 10s from the grid left to pair up, and exactly " +
      "three partners left for them: " +
      "9 (1 and 9) and two 7s (2 and 5).",
    "So all of those partners are needed.",
  ]);
});

test("an explanation counts every potential pair", () => {
  // 15 goes with 16, 8 and 14. The 8 is already paired, and there is no room for the 1 and 14 that 14 needs.
  const state = updateLine(
    placeNumbers(
      { grid: [8, 12, 15, 14, 16], line: [1, null, null, 15] },
      2,
      6,
    ),
  );
  assert.deepEqual(explainPlacing(state, 15), [
    "The 15 in the grid has three possible partners, but 16 (1 and 15) " +
      "is the only remaining option.",
  ]);
});

test("an explanation says what is in the way in the line", () => {
  const noRoom = createNoRoomAcrossSeveralGaps(anyLevel);
  const noRoomFor14 = placeNumbers(
    { grid: [8, 12, 15, 14, 16], line: [1, null, null, 15] },
    2,
    6,
  );
  assert.deepEqual(explainFirstPair(noRoom, noRoomFor14), [
    "The only places for 14 in the bottom strip have already been taken " +
      "by 2 and 6.",
  ]);
  const roomForOne5 = placeNumbers(
    { grid: [10, 25, 8, 15], line: [3, 5, null, 7] },
    3,
    5,
  );
  assert.deepEqual(explainFirstPair(noRoom, roomForOne5), [
    "The bottom strip only has one place left for 5, and this needs two.",
  ]);
});

test("an explanation of a closed group says what needs the partners", () => {
  const state = createInitialState({
    grid: [33, 140, 22, 72, 23, 90, 27, 162],
    line: blanks(8),
  });
  assert.deepEqual(explainFirstPair(createClosedGroup(4, anyLevel), state), [
    "In the grid, 140, 22, 90 and 162 can only pair with 33, 72, 27 and 23.",
    "That's four numbers sharing four partners, so all of those " +
      "partners are needed there, including 72 and 27.",
  ]);
});

test("an explanation of a chain follows it to the dead end", () => {
  const state = createInitialState({
    grid: [33, 252, 29, 28, 11, 30, 17, 52],
    line: blanks(8),
  });
  assert.deepEqual(explainFirstPair(createPlainChain(1), state), [
    "Suppose the 28 in the grid did pair with 52 (2 and 26).",
    "Then the 29 in the grid has to pair with 30 (1 and 29), because " +
      "the 28 in the grid is already paired up.",
    "Then the 11 in the grid has nothing left to pair with, because " +
      "the 28 and the 30 in the grid are already paired up.",
  ]);
});
