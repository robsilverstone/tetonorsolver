import assert from "node:assert/strict";
import { test } from "node:test";
import { findDeadEnd } from "../../src/logic/deadEnd.ts";
import { createInitialState } from "../../src/logic/solverState.ts";

test("finds nothing wrong while every number still has a pair", () => {
  assert.equal(
    findDeadEnd(createInitialState({ grid: [10, 24], line: [4, null] })),
    null,
  );
});

test("notices a grid number with no pair", () => {
  const deadEnd = findDeadEnd(
    createInitialState({ grid: [10, 23], line: [null, null] }),
  );
  assert.deepEqual(deadEnd, {
    subject: { gridNumber: 10 },
    problem: "the 10 in the grid has nothing left to pair with",
  });
});

test("notices a repeated grid number with fewer pairs than copies", () => {
  const state = createInitialState({
    grid: [16, 16, 48, 19],
    line: [null, null, null, null],
  });
  assert.equal(
    findDeadEnd(state)?.problem,
    "there are two 16s from the grid left to pair up, but only enough " +
      "partners left for one of them: 48 (4 and 12)",
  );
});

test("notices an odd number of 4s when 2 and 2 is their only pair", () => {
  const state = createInitialState({
    grid: [4, 4, 4, 19],
    line: [null, null, null, null],
  });
  assert.equal(
    findDeadEnd(state)?.problem,
    "there are three 4s from the grid left to pair up, but only enough " +
      "partners left for two of them: 4 (2 and 2)",
  );
});

test("notices a line number that no pair can use", () => {
  const state = createInitialState({ grid: [10, 24], line: [4, 5, null] });
  assert.equal(
    findDeadEnd(state)?.problem,
    "no pair left in the grid can use the 5 in the bottom strip",
  );
});
