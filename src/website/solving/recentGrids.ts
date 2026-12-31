import { difficulties } from "../../puzzle/difficulty.ts";

const STORAGE_KEY = "recentGrids";

const MOST_GRIDS_NEEDED = Math.max(
  ...difficulties.map(({ recentPuzzlesToAvoid }) => recentPuzzlesToAvoid),
);

/** The grid numbers of the last few puzzles that were generated in this browser, starting with the latest. */
export function readRecentGrids(): number[][] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    // Some browsers can be set to block this. Puzzles still work, but might share numbers.
    return [];
  }
}

export function rememberGrid(grid: number[]): void {
  const recentGrids = [grid, ...readRecentGrids()].slice(0, MOST_GRIDS_NEEDED);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recentGrids));
  } catch {
    // The same browsers block this too.
  }
}
