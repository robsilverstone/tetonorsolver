import { findDifferentPairs } from "../puzzle.ts";
import type { PairPlacement } from "../puzzle.ts";
import {
  findOptionsForCell,
  pairsFitLine,
  placePair,
  usesCell,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  describeLackOfRoom,
  describePartner,
  explainEveryPossibility,
  joinWords,
} from "./technique.ts";
import type { Technique } from "./technique.ts";

/** When every pair for a grid number needs the same place in the line, no other pair can use it. */
export const gridNumberClaimsLineNumber: Technique = {
  name: "Grid number claims a line number",
  findDeduction(state) {
    for (const cell of state.unsolvedCells) {
      const options = findOptionsForCell(state, cell);
      const fitsBesideAnOption = (candidate: PairPlacement) =>
        options.some((option) => pairsFitLine(state, [option, candidate]));
      const eliminated = state.candidates.filter(
        (candidate) =>
          !usesCell(candidate, cell) && !fitsBesideAnOption(candidate),
      );
      if (options.length > 0 && eliminated.length > 0) {
        return {
          explain: (pair) =>
            explainClashWithOptions(
              state,
              state.puzzle.grid[cell],
              findDifferentPairs(options),
              pair,
            ),
          placed: [],
          eliminated,
        };
      }
    }
    return null;
  },
};

function explainClashWithOptions(
  state: SolverState,
  gridNumber: number,
  options: PairPlacement[],
  pair: PairPlacement,
): string[] {
  const partners = options.map((option) => describePartner(gridNumber, option));
  const possibilities = options.map((option, index) => ({
    description: `it's ${partners[index]}`,
    problem: describeLackOfRoom(placePair(state, option), pair),
  }));
  return [
    `The ${gridNumber} in the grid has to pair with ` +
      `${joinWords(partners, "or")}.`,
    ...explainEveryPossibility(possibilities),
  ];
}
