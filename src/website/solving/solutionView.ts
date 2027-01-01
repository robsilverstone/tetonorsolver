import type { NumberPair } from "../../puzzle/puzzle.ts";
import type { Board } from "../board/board.ts";
import type { SolvedBoard } from "./boardSolver.ts";
import { highlightPairs, noHighlights } from "./highlights.ts";
import type { Highlights } from "./highlights.ts";
import { layOutStage } from "./solutionLayout.ts";
import type { PairLayout } from "./solutionLayout.ts";
import type { SolutionStage } from "./solutionPath.ts";

/** What the player is looking at in a solved puzzle. */
export type SolutionView = Pick<SolvedBoard, "solutions"> & {
  solutionIndex: number;
  /** The stages that lead to this solution. */
  stages: SolutionStage[];
  /** The stage that is open, or null when the finished solution is showing. */
  stageIndex: number | null;
  /** The last step that was pressed. The finished solution comes after every stage. */
  highlightedStepIndex: number;
  tappedPair: PairLayout | null;
};

export function listShownPairs(
  { solutions, solutionIndex, stages, stageIndex }: SolutionView,
  board: Board,
): PairLayout[] {
  const chosenSolution = solutions[solutionIndex];
  if (stageIndex === null) {
    return chosenSolution;
  }
  return layOutStage(stages[stageIndex].placedSoFar, chosenSolution);
}

export function listRuledOutPairs({
  stages,
  stageIndex,
}: SolutionView): NumberPair[] {
  return stageIndex === null ? [] : stages[stageIndex].ruledOutSoFar;
}

export function highlightSolution(
  view: SolutionView,
  shownPairs: PairLayout[],
): Highlights {
  if (view.tappedPair !== null) {
    return highlightPairs([view.tappedPair]);
  }
  if (view.stageIndex === null) {
    return noHighlights;
  }
  // The newest pair is always last.
  return highlightPairs(
    shownPairs.slice(-1),
    view.stages[view.stageIndex].ruledOut,
  );
}
