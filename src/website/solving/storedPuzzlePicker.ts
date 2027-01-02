import { PACKED_LENGTH, unpackPuzzle } from "../../puzzle/packedPuzzle.ts";
import type { Puzzle } from "../../puzzle/puzzle.ts";
import { shuffleIndexes } from "../../puzzle/puzzleBuilder.ts";

export type PickedPuzzle = {
  puzzle: Puzzle;
  /** Where it is among the stored puzzles of its difficulty, counting from 0. */
  position: number;
};

/**
 * Picks a stored puzzle that the player has not had, or any of them once they have had them all. If it can, it picks one
 * that shares no grid numbers with the grids to avoid.
 */
export function pickStoredPuzzle(
  packedPuzzles: string,
  usedPositions: number[],
  gridsToAvoid: number[][],
): PickedPuzzle {
  function unpackPuzzleAt(position: number): PickedPuzzle {
    const start = position * PACKED_LENGTH;
    const packedPuzzle = packedPuzzles.slice(start, start + PACKED_LENGTH);
    return { puzzle: unpackPuzzle(packedPuzzle), position };
  }

  const puzzleCount = packedPuzzles.length / PACKED_LENGTH;
  const positions = shuffleIndexes(puzzleCount, Math.random);
  const unusedPositions = positions.filter(
    (position) => !usedPositions.includes(position),
  );
  const choices = unusedPositions.length > 0 ? unusedPositions : positions;
  const numbersToAvoid = gridsToAvoid.flat();
  for (const position of choices) {
    const pickedPuzzle = unpackPuzzleAt(position);
    const { grid } = pickedPuzzle.puzzle;
    if (!grid.some((number) => numbersToAvoid.includes(number))) {
      return pickedPuzzle;
    }
  }
  return unpackPuzzleAt(choices[0]);
}
