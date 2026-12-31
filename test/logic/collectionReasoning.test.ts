import assert from "node:assert/strict";
import { test } from "node:test";
import { findEveryStage } from "../../src/logic/solvingStage.ts";
import { describePuzzle, puzzleCollection } from "../puzzleCollection.ts";

test("no puzzle needs harder logic than when it was collected", () => {
  const puzzlesWithOneSolution = puzzleCollection.filter(
    ({ solutionCount }) => solutionCount === 1,
  );
  for (const puzzle of puzzlesWithOneSolution) {
    const stages = findEveryStage(puzzle);
    const hardestLevel =
      stages && Math.max(...stages.map(({ level }) => level));
    // A guess is harder than any level.
    assert.ok(
      (hardestLevel ?? Infinity) <= (puzzle.hardestLevel ?? Infinity),
      `${describePuzzle(puzzle)} now needs level ${hardestLevel}`,
    );
  }
});
