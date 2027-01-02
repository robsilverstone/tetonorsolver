const STORAGE_KEY = "usedStoredPuzzles";

/** The positions of the stored puzzles that the player has had, by the name of the difficulty. */
type UsedPositions = Record<string, number[]>;

export function readUsedPositions(difficultyName: string): number[] {
  return readAllUsedPositions()[difficultyName] ?? [];
}

export function rememberUsedPosition(
  difficultyName: string,
  position: number,
): void {
  const usedPositions = readUsedPositions(difficultyName);
  // A puzzle only comes up again once the player has had them all, so this is the start of another round.
  const isNewRound = usedPositions.includes(position);
  const allUsedPositions: UsedPositions = {
    ...readAllUsedPositions(),
    [difficultyName]: isNewRound ? [position] : [...usedPositions, position],
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allUsedPositions));
  } catch {
    // Some browsers can be set to block this. Puzzles still work, but might come up again sooner.
  }
}

function readAllUsedPositions(): UsedPositions {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    // The same browsers block this too.
    return {};
  }
}
