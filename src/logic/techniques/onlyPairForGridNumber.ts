import { spellOut } from "../lineNeeds.ts";
import type { NumberPair } from "../../puzzle/puzzle.ts";
import {
  countSolvableCopies,
  countUnsolvedCopies,
  findOptionsForGridNumber,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  capitalise,
  describeCopy,
  describeExactPartners,
  describePartner,
  explainLastOption,
  findOtherPotentialPairs,
} from "./technique.ts";
import type { Deduction } from "./technique.ts";

/** Finds a pair that an unsolved grid number has to use, or null if it still has a choice. */
export function findPairForGridNumber(
  state: SolverState,
  gridNumber: number,
): Deduction | null {
  const options = findOptionsForGridNumber(state, gridNumber);
  const isEveryOptionNeeded =
    countSolvableCopies(state, options) ===
    countUnsolvedCopies(state, gridNumber);
  if (options.length === 0 || !isEveryOptionNeeded) {
    return null;
  }
  return {
    explain: (_, rivalCount = 0) =>
      explainOptions(state, gridNumber, options, rivalCount),
    subject: { gridNumber },
    placed: [options[0]],
    eliminated: [],
  };
}

function explainOptions(
  state: SolverState,
  gridNumber: number,
  options: NumberPair[],
  rivalCount: number,
): string[] {
  const copiesLeft = countUnsolvedCopies(state, gridNumber);
  if (options.length > 1) {
    const partners = describeExactPartners(
      state,
      gridNumber,
      options,
      rivalCount,
    );
    return [
      `${capitalise(partners)}.`,
      `So ${copiesLeft === 2 ? "both" : "all"} of those partners are needed.`,
    ];
  }
  const [pair] = options;
  const partner = describePartner(gridNumber, pair);
  const name = capitalise(
    copiesLeft === 1
      ? describeCopy(state, gridNumber)
      : `each ${gridNumber} left in the grid`,
  );
  const optionCount =
    findOtherPotentialPairs(state, { gridNumber }, pair).length + 1;
  if (optionCount === 1) {
    return [`${name} has only one possible partner: ${partner}.`];
  }
  const statement = `${name} has ${spellOut(optionCount)} possible partners`;
  return [explainLastOption(statement, partner, { optionCount, rivalCount })];
}
