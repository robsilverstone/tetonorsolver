import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertValidPuzzle,
  findIsolatedPairs,
  findLineSlots,
  findPairFromSumAndProduct,
  listPairNumbers,
  numbersFitLine,
  visiblyLackRoom,
} from "../../src/puzzle/puzzle.ts";
import { examplePuzzle } from "../examplePuzzles.ts";

test("finds the pair with a given sum and product", () => {
  assert.deepEqual(findPairFromSumAndProduct(10, 24), {
    smaller: 4,
    larger: 6,
  });
  assert.deepEqual(findPairFromSumAndProduct(10, 25), {
    smaller: 5,
    larger: 5,
  });
  assert.deepEqual(findPairFromSumAndProduct(25, 24), {
    smaller: 1,
    larger: 24,
  });
});

test(
  "finds no pair when the sum and product do not match " + "whole numbers",
  () => {
    assert.equal(findPairFromSumAndProduct(10, 23), null);
    assert.equal(findPairFromSumAndProduct(10, 26), null);
  },
);

test("limits each blank to the range between the nearest given numbers", () => {
  assert.deepEqual(findLineSlots([null, 6, null, null, 9, null]), [
    { lowest: 1, highest: 6 },
    { lowest: 6, highest: 6 },
    { lowest: 6, highest: 9 },
    { lowest: 6, highest: 9 },
    { lowest: 9, highest: 9 },
    { lowest: 9, highest: Infinity },
  ]);
});

test("checks whether numbers fit the line together", () => {
  const slots = findLineSlots([null, 6, null, 9]);
  assert.equal(numbersFitLine(slots, [6, 6, 6, 9]), true);
  assert.equal(numbersFitLine(slots, [9, 2, 8]), true);
  assert.equal(numbersFitLine(slots, [2, 3]), false);
  assert.equal(numbersFitLine(slots, [10]), false);
});

test("sees a lack of room only where a number has one gap to go in", () => {
  const line = [null, 6, null, 9];
  assert.equal(visiblyLackRoom(line, [2, 3]), true);
  assert.equal(visiblyLackRoom(line, [10]), true);
  assert.equal(visiblyLackRoom(line, [2, 8]), false);
  // The 2 fills the first gap, so the second is the only one left for another 6.
  assert.equal(visiblyLackRoom(line, [2, 6, 6, 6]), true);
  // Another 6 could go in either gap, so it takes more thought to see that there are too many.
  assert.equal(visiblyLackRoom(line, [6, 6, 6, 6]), false);
  assert.equal(numbersFitLine(findLineSlots(line), [6, 6, 6, 6]), false);
});

test("rejects puzzles that break the rules", () => {
  assert.doesNotThrow(() => assertValidPuzzle(examplePuzzle));
  assert.throws(
    () => assertValidPuzzle({ ...examplePuzzle, grid: [10, 24] }),
    /grid must have 16/,
  );
  assert.throws(
    () => assertValidPuzzle({ ...examplePuzzle, line: [4, 6] }),
    /bottom strip must have 16/,
  );
  assert.throws(
    () =>
      assertValidPuzzle({
        ...examplePuzzle,
        grid: examplePuzzle.grid.with(0, 0),
      }),
    /positive whole/,
  );
  assert.throws(
    () =>
      assertValidPuzzle({
        ...examplePuzzle,
        line: examplePuzzle.line.with(2, 5),
      }),
    /ascending/,
  );
});

/** Fills the rest of the grid with a number that cannot pair with anything. */
function fillGrid(gridNumbers: number[]): number[] {
  return [...gridNumbers, ...Array(16 - gridNumbers.length).fill(500)];
}

test("finds grid numbers with no possible partner except each other", () => {
  const line = Array(16).fill(null);
  for (const gridNumbers of [
    [12, 20],
    [12, 20, 12, 20],
  ]) {
    const isolatedPairs = findIsolatedPairs({
      grid: fillGrid(gridNumbers),
      line,
    });
    assert.deepEqual(listPairNumbers(isolatedPairs), [2, 10]);
  }
});

test("a pair is not isolated if either grid number has another option", () => {
  // The 12 can be the sum of 2 and 10, or the product of 3 and 4.
  const grid = fillGrid([12, 20, 7]);
  const line = Array(16).fill(null);
  assert.deepEqual(findIsolatedPairs({ grid, line }), []);
});

test("a pair is isolated if the line has no room for the other options", () => {
  const grid = fillGrid([12, 20, 7]);
  const line = [2, 10, ...Array(14).fill(null)];
  const isolatedPairs = findIsolatedPairs({ grid, line });
  assert.deepEqual(listPairNumbers(isolatedPairs), [2, 10]);
});
