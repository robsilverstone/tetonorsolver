import { spellOut } from "../lineNeeds.ts";
import type { PairPlacement } from "../../puzzle/puzzle.ts";
import { findPartnerCells, usesCell } from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { listGridNumbers } from "./technique.ts";
import type { Technique } from "./technique.ts";

/** An unsolved cell, with every cell it could be paired with. */
type CellWithPartners = {
  cell: number;
  partnerCells: number[];
};

/** Several cells, with every cell that any of them could be paired with. */
type Group = {
  cells: number[];
  partnerCells: number[];
};

/**
 * When a group of grid numbers can only be partnered by an equally small set of other grid numbers,
 * those partners are all taken, so they cannot pair with anything outside the group.
 */
export function createClosedGroup(size: number, level: number): Technique {
  return {
    name: `Closed group of ${size}`,
    family: "Closed group",
    level,
    *findDeductions(state) {
      for (const { cells, partnerCells } of findClosedGroups(state, size)) {
        const eliminated = state.candidates.filter(
          (candidate) =>
            usesAnyCell(candidate, partnerCells) &&
            !usesAnyCell(candidate, cells),
        );
        if (eliminated.length > 0) {
          yield {
            explain: (pair) =>
              explainTakenPartners(state, { cells, partnerCells }, pair),
            placed: [],
            eliminated,
          };
        }
      }
    },
  };
}

function explainTakenPartners(
  state: SolverState,
  { cells, partnerCells }: Group,
  pair: PairPlacement,
): string[] {
  const neededCells = partnerCells.filter((cell) => usesCell(pair, cell));
  const neededNumbers = listGridNumbers(state, neededCells);
  const count = spellOut(cells.length);
  return [
    `In the grid, ${listGridNumbers(state, cells)} can only pair with ` +
      `${listGridNumbers(state, partnerCells)}.`,
    `That's ${count} numbers sharing ${count} partners, ` +
      `so all of those partners are needed there, including ${neededNumbers}.`,
  ];
}

function findClosedGroups(state: SolverState, groupSize: number): Group[] {
  const cellsWithPartners = state.unsolvedCells.map((cell) => ({
    cell,
    partnerCells: findPartnerCells(state, cell),
  }));
  const possibleMembers = cellsWithPartners.filter(
    ({ partnerCells }) => partnerCells.length <= groupSize,
  );
  const groups = buildGroups(possibleMembers, groupSize, {
    cells: [],
    partnerCells: [],
  });
  return groups.filter(isClosed);
}

/** Adds one cell at a time, giving up on a group as soon as it has too many partners. */
function buildGroups(
  possibleMembers: CellWithPartners[],
  groupSize: number,
  group: Group,
): Group[] {
  if (group.cells.length === groupSize) {
    return [group];
  }
  return possibleMembers.flatMap((member, index) => {
    const partnerCells = [
      ...new Set([...group.partnerCells, ...member.partnerCells]),
    ];
    if (partnerCells.length > groupSize) {
      return [];
    }
    const largerGroup = { cells: [...group.cells, member.cell], partnerCells };
    const laterMembers = possibleMembers.slice(index + 1);
    return buildGroups(laterMembers, groupSize, largerGroup);
  });
}

function isClosed({ cells, partnerCells }: Group): boolean {
  const hasPartnerInside = partnerCells.some((partnerCell) =>
    cells.includes(partnerCell),
  );
  return partnerCells.length === cells.length && !hasPartnerInside;
}

function usesAnyCell(candidate: PairPlacement, cells: number[]): boolean {
  return cells.some((cell) => usesCell(candidate, cell));
}
