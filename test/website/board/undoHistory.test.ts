import assert from "node:assert/strict";
import { test } from "node:test";
import { createEmptyBoard } from "../../../src/website/board/board.ts";
import type { Board } from "../../../src/website/board/board.ts";
import {
  emptyHistory,
  finishEdit,
  recordStep,
  takeLastStep,
} from "../../../src/website/board/undoHistory.ts";
import type { UndoHistory } from "../../../src/website/board/undoHistory.ts";

const TYPING = "typing in line 0";

function createBoardWith(lineNumber: number | null): Board {
  const board = createEmptyBoard();
  return { ...board, line: board.line.with(0, lineNumber) };
}

function record(
  history: UndoHistory<string>,
  lineNumber: number | null,
  edit: string | null,
  views?: string,
) {
  return recordStep(
    history,
    { board: createBoardWith(lineNumber), views: views ?? null },
    edit,
  );
}

test("there is nothing to undo at first", () => {
  assert.equal(takeLastStep(emptyHistory, createEmptyBoard()), null);
});

test("typing a whole number is one step", () => {
  const history = record(record(emptyHistory, null, TYPING), 3, TYPING);
  const undone = takeLastStep(history, createBoardWith(38));
  assert.equal(undone?.step.board.line[0], null);
  assert.equal(undone?.history.steps.length, 0);
});

test("typing, deleting and coming back to a cell are separate steps", () => {
  let history = record(emptyHistory, null, TYPING);
  history = record(history, 38, "deleting from line 0");
  history = record(history, 3, TYPING);
  history = record(finishEdit(history), 35, TYPING);
  assert.deepEqual(
    history.steps.map(({ board }) => board.line[0]),
    [null, 38, 3, 35],
  );
});

test("typing after an undo is a new step", () => {
  const history = record(record(emptyHistory, null, null), 5, TYPING);
  const undone = takeLastStep(history, createBoardWith(6))!;
  assert.equal(record(undone.history, 5, TYPING).steps.length, 2);
});

test("skips steps that would not change anything", () => {
  const history = record(record(emptyHistory, null, null), 38, TYPING);
  assert.equal(
    takeLastStep(history, createBoardWith(38))?.step.board.line[0],
    null,
  );
});

test("keeps what was open before the puzzle was replaced", () => {
  const history = record(emptyHistory, 38, null, "table");
  assert.equal(takeLastStep(history, createEmptyBoard())?.step.views, "table");
});

test("undoing can close a view without changing the board", () => {
  const history = record(emptyHistory, 38, null, "nothing open");
  const undone = takeLastStep(history, createBoardWith(38));
  assert.equal(undone?.step.views, "nothing open");
  assert.equal(undone?.history.steps.length, 0);
});
