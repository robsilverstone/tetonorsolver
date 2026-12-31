import type { Puzzle } from "../src/puzzle/puzzle.ts";
import collection from "./puzzleCollection.json" with { type: "json" };

export type CollectedPuzzle = Puzzle & {
  style: string;
  solutionCount: number;
  /** The level of the hardest stage when the puzzle was collected, or null if part of it had to be guessed. */
  hardestLevel: number | null;
};

/** Generated puzzles of many styles. Between them they use every technique. */
export const puzzleCollection: CollectedPuzzle[] = collection;

export function describePuzzle({ style, grid, line }: CollectedPuzzle): string {
  return (
    `${style} puzzle "${grid.join(" ")}" ` +
    `"${line.map((entry) => entry ?? "_").join(" ")}"`
  );
}
