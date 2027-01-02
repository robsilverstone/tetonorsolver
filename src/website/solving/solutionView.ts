import type { LineEntry, NumberPair } from "../../puzzle/puzzle.ts";
import { clearEntries } from "../board/board.ts";
import type { Board } from "../board/board.ts";
import type { SolvedBoard } from "./boardSolver.ts";
import { highlightPairs, noHighlights } from "./highlights.ts";
import type { Highlights } from "./highlights.ts";
import {
  addLineIndexes,
  addPairsToBoard,
  layOutStage,
} from "./solutionLayout.ts";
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

/**
 * Shows the finished solution on the board. While a stage is open, this shows only what is known by then, and leaves out anything
 * that was filled in before.
 */
export function addSolutionToBoard(
  { solutions, solutionIndex, stages, stageIndex }: SolutionView,
  board: Board,
): Board {
  const chosenSolution = solutions[solutionIndex];
  if (stageIndex === null) {
    return addPairsToBoard(board, chosenSolution);
  }
  const stage = stages[stageIndex];
  const pairs = layOutStage(stage.placedSoFar, chosenSolution);
  const puzzleBoard = clearEntries(board);
  // The stage has its own line, because the places of some of these numbers may not be certain yet.
  const { cells } = addPairsToBoard(
    puzzleBoard,
    pairs.map((pair) => ({ ...pair, lineIndexes: [] })),
  );
  const { line } = stage;
  const deducedLineIndexes = [...line.keys()].filter(
    (index) => puzzleBoard.line[index] === null && line[index] !== null,
  );
  return { ...puzzleBoard, cells, line, deducedLineIndexes };
}

/** Lists the pairs found by the end of the stage that is open, and where they are on the board that shows it. */
export function listShownPairs(
  { solutions, solutionIndex, stages, stageIndex }: SolutionView,
  shownBoard: Board,
): PairLayout[] {
  const chosenSolution = solutions[solutionIndex];
  if (stageIndex === null) {
    return chosenSolution;
  }
  const pairs = layOutStage(stages[stageIndex].placedSoFar, chosenSolution);
  const earlierPairs = pairs.slice(0, -1);
  const findLineIndexes = (wantedPairs: PairLayout[], line: LineEntry[]) =>
    addLineIndexes(wantedPairs, { ...shownBoard, line });
  // An earlier pair can be waiting to place the same number as the newest one. The newest pair's copy goes in first.
  const placesTakenEarlier =
    stageIndex === 0
      ? []
      : findLineIndexes(earlierPairs, stages[stageIndex - 1].line);
  const newestPair = findLineIndexes(
    pairs.slice(-1),
    leaveOutPlaces(shownBoard.line, placesTakenEarlier),
  );
  return [
    ...findLineIndexes(
      earlierPairs,
      leaveOutPlaces(shownBoard.line, newestPair),
    ),
    ...newestPair,
  ];
}

function leaveOutPlaces(line: LineEntry[], pairs: PairLayout[]): LineEntry[] {
  const takenIndexes = pairs.flatMap(({ lineIndexes }) => lineIndexes);
  return line.map((entry, index) =>
    takenIndexes.includes(index) ? null : entry,
  );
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
