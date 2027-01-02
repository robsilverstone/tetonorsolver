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
import { pickStoredPuzzle } from "./storedPuzzlePicker.ts";

const tasks = {
  solve: solveBoard,
  explainSolution: explainSolvedBoard,
  findHint,
  findCorrectNumber,
  checkBoard,
  findProblemWithPuzzle,
  generate: generatePuzzle,
  pickStoredPuzzle,
};

export type Tasks = typeof tasks;

export type TaskRequest = {
  taskId: number;
  taskName: keyof Tasks;
  parameters: unknown[];
};

export type TaskResponse = {
  /** Which request this answers. */
  taskId: number;
  result: unknown;
};

function generatePuzzle(
  difficulty: Difficulty,
  recentGrids: number[][],
): Puzzle {
  return buildPuzzle({ difficulty, recentGrids });
}

self.onmessage = ({ data }: MessageEvent<TaskRequest>) => {
  const runTask = tasks[data.taskName] as (...parameters: unknown[]) => unknown;
  const result = runTask(...data.parameters);
  self.postMessage({ taskId: data.taskId, result } satisfies TaskResponse);
};
