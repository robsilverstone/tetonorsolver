import { isStillOnBoard } from "./board.ts";
import type { Board } from "./board.ts";

/** What to go back to. Views are whatever was open around the board, for steps that open or close something. */
export type UndoStep<Views> = {
  board: Board;
  views: Views | null;
};

export type UndoHistory<Views> = {
  steps: UndoStep<Views>[];
  /** Names the edit in progress, so that typing a whole number is one step and not one for each digit. */
  currentEdit: string | null;
};

export const emptyHistory: UndoHistory<never> = {
  steps: [],
  currentEdit: null,
};

/** Remembers the board as it was before a change. An edit with the same name as the last one joins on to it. */
export function recordStep<Views>(
  history: UndoHistory<Views>,
  step: UndoStep<Views>,
  edit: string | null,
): UndoHistory<Views> {
  const continuesEdit = edit !== null && edit === history.currentEdit;
  return continuesEdit
    ? history
    : { steps: [...history.steps, step], currentEdit: edit };
}

/** Makes the next change a new step, even if it is in the same place as the last one. */
export function finishEdit<Views>(
  history: UndoHistory<Views>,
): UndoHistory<Views> {
  return history.currentEdit === null
    ? history
    : { ...history, currentEdit: null };
}

/** Finds the step to go back to, and the history that is left. Returns null if there is nothing to undo. */
export function takeLastStep<Views>(
  history: UndoHistory<Views>,
  currentBoard: Board,
): { step: UndoStep<Views>; history: UndoHistory<Views> } | null {
  // Typing over a number with the same number changes nothing in the end, so undoing it would look broken.
  let stepIndex = history.steps.length - 1;
  while (
    stepIndex >= 0 &&
    history.steps[stepIndex].views === null &&
    haveSameEntries(history.steps[stepIndex].board, currentBoard)
  ) {
    stepIndex--;
  }
  if (stepIndex === -1) {
    return null;
  }
  return {
    step: history.steps[stepIndex],
    history: { steps: history.steps.slice(0, stepIndex), currentEdit: null },
  };
}

export function haveSameEntries(first: Board, second: Board): boolean {
  return isStillOnBoard(first, second) && isStillOnBoard(second, first);
}
