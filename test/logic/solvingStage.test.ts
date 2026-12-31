import assert from "node:assert/strict";
import { test } from "node:test";
import type { Puzzle } from "../../src/puzzle/puzzle.ts";
import {
  countTechniques,
  findEveryStage,
  findNextStage,
  finishStage,
} from "../../src/logic/solvingStage.ts";
import type { SolvingStage } from "../../src/logic/solvingStage.ts";
import { createInitialState } from "../../src/logic/solverState.ts";
import {
  difficultyTable,
  eliminatingTechniques,
} from "../../src/logic/techniques/allTechniques.ts";
import { placingRatings } from "../../src/logic/techniques/placing.ts";
import { techniquePuzzles } from "../../src/website/devPuzzles/devPuzzles.ts";
import { examplePuzzle, puzzleWithManySolutions } from "../examplePuzzles.ts";

const n = null;

const puzzleNeedingTwoTechniques: Puzzle = {
  grid: [26, 30, 10, 24, 40, 90, 120, 13, 7, 21, 300, 12, 11, 25, 35, 144],
  line: [n, n, n, 5, n, 6, n, n, n, n, n, 15, 15, n, n, n],
};

function listTechniques({ eliminations }: SolvingStage): string[] {
  return eliminations.map(({ technique }) => technique.name);
}

function createStageUsing(
  placingName: string,
  ...techniqueNames: string[]
): SolvingStage {
  const deduction = { explain: () => [], placed: [], eliminated: [] };
  const findTechnique = (techniqueName: string) =>
    eliminatingTechniques.find(({ name }) => name === techniqueName)!;
  return {
    eliminations: techniqueNames.map((techniqueName) => ({
      technique: findTechnique(techniqueName),
      deduction,
    })),
    placing: deduction,
    placingRating: placingRatings.find(({ name }) => name === placingName)!,
    level: 0,
  };
}

test("each stage settles one pair, until there are none left", () => {
  assert.equal(findEveryStage(examplePuzzle)?.length, 8);
});

test("there are no stages if part of the puzzle can only be guessed", () => {
  assert.equal(findEveryStage(puzzleWithManySolutions), null);
});

test("a second technique makes a stage one level harder", () => {
  const stages = findEveryStage(puzzleNeedingTwoTechniques)!;
  assert.deepEqual(listTechniques(stages[4]), [
    "One step ahead",
    "Closed group of 3",
  ]);
  assert.equal(stages[4].level, 4);
  assert.deepEqual(listTechniques(stages[5]), [
    "One step ahead",
    "Closed group of 2",
  ]);
  assert.equal(stages[5].level, 3);
});

test("counts each different technique once, leaving out level 0", () => {
  const levelZero = "Only pair for a grid number: the rest are ruled out";
  const levelOne = "Only pair for a bottom strip number";
  assert.equal(countTechniques([createStageUsing(levelZero)]), 0);
  assert.equal(
    countTechniques([
      createStageUsing(levelOne),
      createStageUsing(levelOne),
      createStageUsing(levelZero, "One step ahead", "Closed group of 2"),
      createStageUsing(levelZero, "Closed group of 2"),
    ]),
    3,
  );
});

test("counts a technique that combines others as each of them", () => {
  const levelZero = "Only pair for a grid number: the rest are ruled out";
  const countTechniquesIn = (name: string) =>
    countTechniques([createStageUsing(levelZero, name)]);
  assert.equal(countTechniquesIn("One-pair chain with Closed group of 2"), 2);
  assert.equal(countTechniquesIn("One-pair chain: several blanks"), 1);
  const tableNames = difficultyTable.map(({ name }) => name);
  for (const { name, combinedRatings } of eliminatingTechniques) {
    assert.equal(combinedRatings === undefined, tableNames.includes(name));
  }
});

test("no technique leads to an easier stage than the one chosen", () => {
  for (const puzzle of techniquePuzzles) {
    let state = createInitialState(puzzle);
    for (const stage of findEveryStage(puzzle)!) {
      // A pair that is certain already is always chosen, whichever technique is asked for.
      const isCertainAlready = stage.eliminations.length === 0;
      for (const { name } of isCertainAlready ? [] : difficultyTable) {
        const otherStage = findNextStage(state, name)!;
        assert.ok(stage.level <= otherStage.level, `${puzzle.name}: ${name}`);
      }
      state = finishStage(state, stage);
    }
  }
});
