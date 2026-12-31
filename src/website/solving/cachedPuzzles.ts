import type { Difficulty } from "../../puzzle/difficulty.ts";
import type { Puzzle } from "../../puzzle/puzzle.ts";
import puzzleCache from "./puzzleCache.json" with { type: "json" };

/** Puzzles that were built before the website was, for each difficulty by name. */
export type PuzzleCache = Record<
  string,
  {
    /** Shows which rules the puzzles were built to. */
    rulesFingerprint: string;
    puzzles: Puzzle[];
  }
>;

/** Picks a stored puzzle, for when building a new one takes too long. */
export function chooseCachedPuzzle({ name }: Difficulty): Puzzle {
  const { puzzles } = (puzzleCache as PuzzleCache)[name];
  return puzzles[Math.floor(Math.random() * puzzles.length)];
}
