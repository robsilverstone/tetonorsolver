import type { Board } from "../board/board.ts";
import { runInBackground } from "../solving/puzzleWorkerClient.ts";

// These last until the page is closed, so undoing something does not hide that it was used.
const puzzlesWithHelp = new Set<string>();
const puzzlesSolvedBySite = new Set<string>();
const puzzlesSolvedByHand = new Set<string>();

/** Remembers that the player has used any of the ways to solve this puzzle. */
export function rememberHelp(board: Board): void {
  puzzlesWithHelp.add(describePuzzle(board));
}

/** Remembers that the player has pressed Solve puzzle. */
export function rememberSolvedBySite(board: Board): void {
  rememberHelp(board);
  puzzlesSolvedBySite.add(describePuzzle(board));
}

/**
 * Names the events to count after the player changes something by hand. There are none unless that completed the puzzle,
 * which can only happen once for each puzzle. Puzzles from the Solver are left out, as they have no difficulty.
 */
export async function findSolvedByHandEvents(board: Board): Promise<string[]> {
  const { difficultyName } = board;
  const puzzle = describePuzzle(board);
  const hasEverySmallNumber = board.cells.every(
    ({ firstOperand, secondOperand }) =>
      firstOperand !== null && secondOperand !== null,
  );
  if (
    difficultyName === undefined ||
    !hasEverySmallNumber ||
    puzzlesSolvedBySite.has(puzzle)
  ) {
    return [];
  }
  const result = await runInBackground("checkBoard", board);
  const isSolved = "finishedBoard" in result && result.finishedBoard !== null;
  if (!isSolved || puzzlesSolvedByHand.has(puzzle)) {
    return [];
  }
  puzzlesSolvedByHand.add(puzzle);
  const names = puzzlesWithHelp.has(puzzle)
    ? ["solved by hand"]
    : ["solved by hand", "solved by hand alone"];
  return names.map((name) => `${name}/${difficultyName}`);
}

function describePuzzle({ cells, line, givenLine }: Board): string {
  const gridNumbers = cells.map(({ gridNumber }) => gridNumber);
  return [...gridNumbers, ...(givenLine ?? line)].join();
}
