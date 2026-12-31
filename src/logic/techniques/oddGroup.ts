import { spellOut } from "../lineNeeds.ts";
import { findDifferentPairs } from "../../puzzle/puzzle.ts";
import { findPartnerCells, placePair } from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { listGridNumbers } from "./technique.ts";
import type { Technique } from "./technique.ts";

/**
 * Rules out a pair that would cut off an odd number of grid numbers, since one would be left over. Cutting off a single
 * number is left out, because that is what looking one step ahead finds.
 */
export function createOddGroup(size: number, level: number): Technique {
  return {
    name: `Odd group: leaves ${size}`,
    family: "Odd group",
    level,
    *findDeductions(state) {
      for (const candidate of findDifferentPairs(state.candidates)) {
        const isolatedCells = findSmallestOddGroup(placePair(state, candidate));
        if (isolatedCells?.length === size) {
          yield {
            explain: () => explainLeftOver(state, isolatedCells),
            placed: [],
            eliminated: [candidate],
          };
        }
      }
    },
  };
}

function explainLeftOver(
  state: SolverState,
  isolatedCells: number[],
): string[] {
  const gridNumbers = listGridNumbers(state, isolatedCells);
  return [
    `This would leave ${gridNumbers} in the grid with only each ` +
      "other to pair with.",
    `That's ${spellOut(isolatedCells.length)} numbers, so one of ` +
      "them would be left over.",
  ];
}

function findSmallestOddGroup(state: SolverState): number[] | null {
  const groups: number[][] = [];
  for (const cell of state.unsolvedCells) {
    if (!groups.some((group) => group.includes(cell))) {
      groups.push(findConnectedCells(state, cell));
    }
  }
  const oddGroups = groups.filter((group) => group.length % 2 === 1);
  const smallestFirst = oddGroups.sort(
    (first, second) => first.length - second.length,
  );
  return smallestFirst.at(0) ?? null;
}

/** Finds every grid cell that can be reached by moving between possible partners. */
function findConnectedCells(
  state: SolverState,
  startingCell: number,
): number[] {
  const connectedCells = [startingCell];
  // Cells found along the way join the end of the list, so their partners are followed too.
  for (const cell of connectedCells) {
    const newCells = findPartnerCells(state, cell).filter(
      (partnerCell) => !connectedCells.includes(partnerCell),
    );
    connectedCells.push(...newCells);
  }
  return connectedCells;
}
