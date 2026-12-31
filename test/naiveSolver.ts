import type { Puzzle } from "../src/puzzle/puzzle.ts";

/**
 * A deliberately simple solver that shares no code with the real ones, so that it can check them. It
 * pairs up the cells in every possible way and only looks at the line once every cell is used.
 */
export function findPairingsNaively({ grid, line }: Puzzle): string[] {
  const pairings = new Set<string>();

  function pairNextCell(unusedCells: number[], pairs: number[][]): void {
    if (unusedCells.length === 0) {
      const lineNumbers = pairs.flat().sort((first, second) => first - second);
      if (
        line.every(
          (entry, index) => entry === null || entry === lineNumbers[index],
        )
      ) {
        pairings.add(describePairing(pairs));
      }
      return;
    }
    const [cell, ...otherCells] = unusedCells;
    for (const partner of otherCells) {
      const remainingCells = otherCells.filter(
        (otherCell) => otherCell !== partner,
      );
      for (const pair of [
        ...factorise(grid[cell], grid[partner]),
        ...factorise(grid[partner], grid[cell]),
      ]) {
        pairNextCell(remainingCells, [...pairs, pair]);
      }
    }
  }

  pairNextCell(
    grid.map((_, cell) => cell),
    [],
  );
  return [...pairings].sort();
}

export function describePairing(pairs: number[][]): string {
  return pairs
    .map(([smaller, larger]) => `${smaller},${larger}`)
    .sort()
    .join(" ");
}

function factorise(sum: number, product: number): number[][] {
  const pairs: number[][] = [];
  for (let smaller = 1; smaller * smaller <= product; smaller++) {
    const larger = product / smaller;
    if (Number.isInteger(larger) && smaller + larger === sum) {
      pairs.push([smaller, larger]);
    }
  }
  return pairs;
}
