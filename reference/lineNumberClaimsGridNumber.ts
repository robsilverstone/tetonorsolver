import {
  describeHelp,
  findBlankNeeds,
  findPairsThatSupply,
} from "../lineNeeds.ts";
import type { LineNeed } from "../lineNeeds.ts";
import { findDifferentPairs } from "../puzzle.ts";
import type { PairPlacement } from "../puzzle.ts";
import { findOptionsForCell, usesCell } from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { explainNeed, listPairs } from "./technique.ts";
import type { Deduction, Technique } from "./technique.ts";

/**
 * When every pair for several blanks uses the same grid number, that grid number has no other use. A line number or a
 * single blank is left out, because looking one step ahead shows the same thing more simply.
 */
export function createLineNumberClaimsGridNumber(level: number): Technique {
  return {
    name: "Line number claims a grid number: several blanks",
    family: "Line number claims a grid number",
    level,
    *findDeductions(state) {
      const needs = findBlankNeeds(state).filter(
        ({ blankCount }) => blankCount > 1,
      );
      for (const need of needs) {
        yield* ruleOutOtherUsesOfClaimedCells(state, need);
      }
    },
  };
}

function* ruleOutOtherUsesOfClaimedCells(
  state: SolverState,
  need: LineNeed,
): Generator<Deduction> {
  const supplyingPairs = findPairsThatSupply(state, need);
  if (supplyingPairs.length === 0) {
    return;
  }
  const claimedCells = state.unsolvedCells.filter((cell) =>
    supplyingPairs.every((pair) => usesCell(pair, cell)),
  );
  for (const cell of claimedCells) {
    const eliminated = findOptionsForCell(state, cell).filter(
      (option) => !supplyingPairs.includes(option),
    );
    if (eliminated.length > 0) {
      yield {
        explain: () =>
          explainClaim(state, need, state.puzzle.grid[cell], supplyingPairs),
        placed: [],
        eliminated,
      };
    }
  }
}

function explainClaim(
  state: SolverState,
  need: LineNeed,
  gridNumber: number,
  supplyingPairs: PairPlacement[],
): string[] {
  const differentPairs = findDifferentPairs(supplyingPairs);
  const pairList = listPairs(state, differentPairs);
  if (differentPairs.length === 1) {
    return [
      explainNeed(need),
      `The only pair left in the grid that can ${describeHelp(need)} ` +
        `is ${pairList}, ` +
        `so the ${gridNumber} in the grid is needed there.`,
    ];
  }
  return [
    explainNeed(need),
    `The pairs left in the grid that can ${describeHelp(need)} are ` +
      `${pairList}.`,
    `They all use the ${gridNumber} in the grid, so it's needed there.`,
  ];
}
