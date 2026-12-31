import type { PairPlacement } from "../../puzzle/puzzle.ts";
import {
  findOptionsForCell,
  pairsFitLine,
  placePair,
  shareCell,
  usesCell,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  describeClash,
  describePair,
  explainEveryPossibility,
  joinWords,
  listGridNumbers,
} from "./technique.ts";
import type { Technique } from "./technique.ts";

/** An unsolved cell, with every pair that could solve it. */
type CellWithOptions = {
  cell: number;
  options: PairPlacement[];
};

/** Two grid numbers with two options each have four combinations, which is as many as a person can hold in mind. */
const MAXIMUM_COMBINATIONS = 4;

/**
 * Rules out a pair that clashes with every way of solving two other grid numbers together. A pair that uses one of the
 * two is left out, because looking one step ahead shows more simply that the other one would have nothing left.
 */
export function createTwoGridNumbersTogether(level: number): Technique {
  return {
    name: "Two grid numbers together",
    family: "Two grid numbers together",
    level,
    *findDeductions(state) {
      for (const [firstCell, secondCell] of listEveryTwoCells(state)) {
        const combinations = findCombinations(state, firstCell, secondCell);
        if (combinations === null || combinations.length === 0) {
          continue;
        }
        const eliminated = state.candidates.filter(
          (candidate) =>
            !usesCell(candidate, firstCell.cell) &&
            !usesCell(candidate, secondCell.cell) &&
            combinations.every((combination) =>
              clashesWithCombination(state, candidate, combination),
            ),
        );
        if (eliminated.length > 0) {
          yield {
            explain: (pair) => {
              const gridNumbers = listGridNumbers(state, [
                firstCell.cell,
                secondCell.cell,
              ]);
              return [
                `Try every way that ${gridNumbers} in the grid can pair ` +
                  "up. None of them leaves room for this pair.",
                ...explainClashes(state, combinations, pair),
              ];
            },
            placed: [],
            eliminated,
          };
        }
      }
    },
  };
}

function listEveryTwoCells(
  state: SolverState,
): [CellWithOptions, CellWithOptions][] {
  const cells = state.unsolvedCells.map((cell) => ({
    cell,
    options: findOptionsForCell(state, cell),
  }));
  return cells.flatMap((firstCell, index) => {
    const laterCells = cells.slice(index + 1);
    return laterCells.map((secondCell): [CellWithOptions, CellWithOptions] => [
      firstCell,
      secondCell,
    ]);
  });
}

/** Gives up and returns null as soon as there are too many combinations. */
function findCombinations(
  state: SolverState,
  firstCell: CellWithOptions,
  secondCell: CellWithOptions,
): PairPlacement[][] | null {
  const combinations: PairPlacement[][] = [];
  for (const firstOption of firstCell.options) {
    combinations.push(
      ...findCombinationsWithOption(state, firstOption, secondCell),
    );
    if (combinations.length > MAXIMUM_COMBINATIONS) {
      return null;
    }
  }
  return combinations;
}

function findCombinationsWithOption(
  state: SolverState,
  firstOption: PairPlacement,
  secondCell: CellWithOptions,
): PairPlacement[][] {
  if (usesCell(firstOption, secondCell.cell)) {
    return [[firstOption]];
  }
  const compatibleOptions = secondCell.options.filter(
    (secondOption) =>
      !shareCell(firstOption, secondOption) &&
      pairsFitLine(state, [firstOption, secondOption]),
  );
  return compatibleOptions.map((secondOption) => [firstOption, secondOption]);
}

function clashesWithCombination(
  state: SolverState,
  candidate: PairPlacement,
  combination: PairPlacement[],
): boolean {
  if (combination.includes(candidate)) {
    return false;
  }
  const needsSameCell = combination.some((pair) => shareCell(pair, candidate));
  return needsSameCell || !pairsFitLine(state, [...combination, candidate]);
}

/** If one pair in a combination is enough to cause the clash, then that is all that needs mentioning. */
function explainClashes(
  state: SolverState,
  combinations: PairPlacement[][],
  candidate: PairPlacement,
): string[] {
  const possibilities = combinations.map((combination) => {
    const clashingPair = combination.find((pair) =>
      clashesWithCombination(state, candidate, [pair]),
    );
    const pairsToBlame =
      clashingPair === undefined ? combination : [clashingPair];
    return {
      description: `it's ${joinWords(pairsToBlame.map(describePair), "and")}`,
      problem: describeClash(pairsToBlame.reduce(placePair, state), candidate),
    };
  });
  return explainEveryPossibility(possibilities);
}
