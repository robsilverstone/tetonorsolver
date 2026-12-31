import type { Difficulty } from "../../puzzle/difficulty.ts";
import type { Puzzle } from "../../puzzle/puzzle.ts";
import { buildPuzzle } from "../../puzzle/puzzleBuilder.ts";
import { checkBoard, findCorrectNumber } from "./boardChecker.ts";
import {
  explainSolvedBoard,
  findProblemWithPuzzle,
  solveBoard,
} from "./boardSolver.ts";
import { findHint } from "./hintWriter.ts";

const tasks = {
  solve: solveBoard,
  explainSolution: explainSolvedBoard,
  findHint,
  findCorrectNumber,
  checkBoard,
  findProblemWithPuzzle,
  generate: generatePuzzle,
};

export type Tasks = typeof tasks;

export type TaskRequest = {
  taskName: keyof Tasks;
  parameters: unknown[];
};

function generatePuzzle(
  difficulty: Difficulty,
  recentGrids: number[][],
): Puzzle {
  return buildPuzzle({ difficulty, recentGrids });
}

self.onmessage = ({ data }: MessageEvent<TaskRequest>) => {
  const runTask = tasks[data.taskName] as (...parameters: unknown[]) => unknown;
  self.postMessage(runTask(...data.parameters));
};
