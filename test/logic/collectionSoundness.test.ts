import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../src/puzzle/bruteForceSolver.ts";
import {
  findDifferentPairs,
  haveSameNumbers,
  includesPair,
} from "../../src/puzzle/puzzle.ts";
import type { NumberPair, Puzzle, Solution } from "../../src/puzzle/puzzle.ts";
import { createInitialState } from "../../src/logic/solverState.ts";
import type { SolverState } from "../../src/logic/solverState.ts";
import { findEasiestStage, finishStage } from "../../src/logic/solvingStage.ts";
import {
  difficultyTable,
  eliminatingTechniques,
} from "../../src/logic/techniques/allTechniques.ts";
import { findCertainPlacings } from "../../src/logic/techniques/placing.ts";
import { techniquePuzzles } from "../../src/website/devPuzzles/devPuzzles.ts";
import { puzzleCollection } from "../puzzleCollection.ts";

/** The collection does not use the rarest techniques, but these puzzles do. */
const solvablePuzzles: Puzzle[] = [
  ...puzzleCollection.filter(({ solutionCount }) => solutionCount > 0),
  ...techniquePuzzles,
];

/** Separate cases, and chains that combine techniques, take most of the time. Only some of the puzzles try them. */
const PUZZLES_PER_FULL_CHECK = 12;

const tableNames = difficultyTable.map(({ name }) => name);
const quickTechniques = eliminatingTechniques.filter(
  ({ name }) => tableNames.includes(name) && name !== "Separate cases",
);

/** Follows the solver's path through a puzzle, up to the point where it would have to guess. */
function* followStages(puzzle: Puzzle): Generator<SolverState> {
  let state = createInitialState(puzzle);
  while (true) {
    yield state;
    const stage = findEasiestStage(state);
    if (stage === null || state.unsolvedCells.length === 0) {
      return;
    }
    state = finishStage(state, stage);
  }
}

/** Lists what is left to find of a solution, which can use the same pair more than once. */
function findPairsLeft(
  { placements }: Solution,
  placed: NumberPair[],
): NumberPair[] {
  const pairsLeft: NumberPair[] = [...placements];
  for (const placedPair of placed) {
    const index = pairsLeft.findIndex((pair) =>
      haveSameNumbers(pair, placedPair),
    );
    assert.notEqual(index, -1, "a pair was placed that is not in a solution");
    pairsLeft.splice(index, 1);
  }
  return pairsLeft;
}

test("nothing that a solution needs is ever ruled out", () => {
  const usedNames = new Set<string>();
  for (const [index, puzzle] of solvablePuzzles.entries()) {
    const techniques =
      index % PUZZLES_PER_FULL_CHECK === 0
        ? eliminatingTechniques
        : quickTechniques;
    const solutions = findAllSolutions(puzzle);
    for (const state of followStages(puzzle)) {
      const pairsLeftBySolution = solutions.map((solution) =>
        findPairsLeft(solution, state.placed),
      );
      const pairsStillNeeded = findDifferentPairs(pairsLeftBySolution.flat());
      for (const technique of techniques) {
        for (const { eliminated } of technique.findDeductions(state)) {
          usedNames.add(technique.name);
          assert.ok(
            !eliminated.some((pair) => includesPair(pairsStillNeeded, pair)),
            `${technique.name}: ${JSON.stringify(puzzle)}`,
          );
        }
      }
      for (const { placed } of findCertainPlacings(state)) {
        assert.ok(
          pairsLeftBySolution.every((pairsLeft) =>
            includesPair(pairsLeft, placed[0]),
          ),
          `a certain pair: ${JSON.stringify(puzzle)}`,
        );
      }
    }
  }
  const unusedNames = quickTechniques
    .map(({ name }) => name)
    .filter((name) => !usedNames.has(name));
  assert.deepEqual(unusedNames, [], "every row of the table should be tested");
});
