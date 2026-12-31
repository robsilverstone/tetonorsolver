import type { Difficulty } from "../difficulty.ts";
import type { Puzzle } from "../puzzle.ts";
import { buildPuzzle } from "../puzzleBuilder.ts";
import {
  checkBoard,
  explainSolvedBoard,
  findCorrectNumber,
  findHint,
  findProblemWithPuzzle,
  solveBoard,
} from "./boardSolver.ts";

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
