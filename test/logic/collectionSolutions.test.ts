import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../src/puzzle/bruteForceSolver.ts";
import { solveByDeduction } from "../../src/logic/deductiveSolver.ts";
import type { Solution } from "../../src/puzzle/puzzle.ts";
import { describePairing, findPairingsNaively } from "../naiveSolver.ts";
import { describePuzzle, puzzleCollection } from "../puzzleCollection.ts";

function describeSolutions(solutions: Solution[]): string[] {
  const pairings = solutions.map(({ placements }) =>
    placements.map(({ smaller, larger }) => [smaller, larger]),
  );
  return pairings.map(describePairing).sort();
}

const styles = new Set(puzzleCollection.map((puzzle) => puzzle.style));
for (const style of styles) {
  test(`every solver finds the same solutions: ${style}`, () => {
    for (const puzzle of puzzleCollection.filter(
      (collected) => collected.style === style,
    )) {
      const expectedPairings = findPairingsNaively(puzzle);
      assert.equal(
        expectedPairings.length,
        puzzle.solutionCount,
        describePuzzle(puzzle),
      );
      assert.deepEqual(
        describeSolutions(findAllSolutions(puzzle)),
        expectedPairings,
        describePuzzle(puzzle),
      );
      assert.deepEqual(
        describeSolutions(solveByDeduction(puzzle).solutions),
        expectedPairings,
        describePuzzle(puzzle),
      );
    }
  });
}
