import type { Difficulty } from "../../puzzle/difficulty.ts";
import type { Puzzle } from "../../puzzle/puzzle.ts";
import puzzlesInPage from "./puzzlesInPage.json" with { type: "json" };
import { runInBackground } from "./puzzleWorkerClient.ts";
import { readRecentGrids } from "./recentGrids.ts";
import { openStoredPuzzles } from "./storedPuzzleDownload.ts";
import type { StoredPuzzles } from "./storedPuzzleDownload.ts";
import {
  readUsedPositions,
  rememberUsedPosition,
} from "./usedStoredPuzzles.ts";

/** Uses a stored puzzle if there are any for this difficulty. Otherwise, or if they are not downloaded yet, it builds one. */
export async function findNewPuzzle(difficulty: Difficulty): Promise<Puzzle> {
  const packedPuzzles = await findPackedPuzzles(difficulty);
  if (!packedPuzzles) {
    return runInBackground("generate", difficulty, readRecentGrids());
  }
  const { puzzle, position } = await runInBackground(
    "pickStoredPuzzle",
    packedPuzzles,
    readUsedPositions(difficulty.name),
    readRecentGrids().slice(0, difficulty.recentPuzzlesToAvoid),
  );
  rememberUsedPosition(difficulty.name, position);
  return puzzle;
}

async function findPackedPuzzles({
  name,
  puzzleSource,
}: Difficulty): Promise<string | undefined> {
  if (puzzleSource === "built on request") {
    return undefined;
  }
  const storedPuzzles: StoredPuzzles | null =
    puzzleSource === "in the page" ? puzzlesInPage : await openStoredPuzzles();
  return storedPuzzles?.[name];
}
