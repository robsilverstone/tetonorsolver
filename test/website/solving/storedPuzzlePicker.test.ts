import assert from "node:assert/strict";
import { test } from "node:test";
import { packPuzzle } from "../../../src/puzzle/packedPuzzle.ts";
import type { NumberPair } from "../../../src/puzzle/puzzle.ts";
import { pickStoredPuzzle } from "../../../src/website/solving/storedPuzzlePicker.ts";

/** Makes a puzzle that uses one pair eight times, so that it is easy to recognise. */
function packRepeatedPair(smaller: number, larger: number): string {
  const pairs: NumberPair[] = Array(8).fill({ smaller, larger });
  return packPuzzle(pairs, Array(16).fill(null));
}

/** Their grids hold 9 and 10, 10 and 11, 11 and 12, 12 and 13, then 13 and 14. */
const fivePuzzles = [9, 10, 11, 12, 13]
  .map((larger) => packRepeatedPair(1, larger))
  .join("");

test("picks each puzzle that the player has not had", () => {
  const usedPositions: number[] = [];
  for (let count = 1; count <= 5; count++) {
    usedPositions.push(
      pickStoredPuzzle(fivePuzzles, usedPositions, []).position,
    );
  }
  assert.deepEqual(usedPositions.sort(), [0, 1, 2, 3, 4]);
});

test("gives the puzzle that is at the position it picked", () => {
  const { puzzle, position } = pickStoredPuzzle(fivePuzzles, [0, 1, 2, 4], []);
  assert.equal(position, 3);
  assert.deepEqual(new Set(puzzle.grid), new Set([12, 13]));
});

test("picks any puzzle once the player has had them all", () => {
  const { position } = pickStoredPuzzle(fivePuzzles, [0, 1, 2, 3, 4], []);
  assert.ok([0, 1, 2, 3, 4].includes(position));
});

test("avoids grid numbers if it can", () => {
  const gridsToAvoid = [
    [11, 12],
    [13, 14],
  ];
  for (let count = 1; count <= 20; count++) {
    const { position } = pickStoredPuzzle(fivePuzzles, [], gridsToAvoid);
    assert.equal(position, 0);
  }
  const { position } = pickStoredPuzzle(fivePuzzles, [0], gridsToAvoid);
  assert.notEqual(position, 0);
});
