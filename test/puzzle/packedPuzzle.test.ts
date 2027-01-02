import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PACKED_LENGTH,
  packPuzzle,
  unpackPuzzle,
} from "../../src/puzzle/packedPuzzle.ts";
import type { LineEntry, NumberPair } from "../../src/puzzle/puzzle.ts";

function createPair(smaller: number, larger: number): NumberPair {
  return { smaller, larger };
}

function sortNumbers(numbers: number[]): number[] {
  return [...numbers].sort((first, second) => first - second);
}

const _ = null;

const pairs = [
  createPair(1, 6),
  createPair(2, 8),
  createPair(3, 12),
  createPair(4, 9),
  createPair(4, 9),
  createPair(6, 83),
  createPair(9, 9),
  createPair(22, 22),
];
// prettier-ignore
const line: LineEntry[] = [1, _, _, _, 4, _, _, _, _, 9, _, _, _, _, _, 83];

test("unpacks the same grid numbers and the same places in the line", () => {
  const packedPuzzle = packPuzzle(pairs, line);
  assert.equal(packedPuzzle.length, PACKED_LENGTH);
  const puzzle = unpackPuzzle(packedPuzzle);
  const gridNumbers = pairs.flatMap(({ smaller, larger }) => [
    smaller + larger,
    smaller * larger,
  ]);
  assert.deepEqual(sortNumbers(puzzle.grid), sortNumbers(gridNumbers));
  assert.deepEqual(puzzle.line, line);
});

test("a repeated line number is shown in the same place as before", () => {
  // The line has four 9s, and only one of them is shown.
  for (const place of [8, 9, 10, 11]) {
    const lineWithOne9 = line.map((entry, index) => {
      const isOther9 = entry === 9 && index !== place;
      return index === place ? 9 : isOther9 ? null : entry;
    });
    const puzzle = unpackPuzzle(packPuzzle(pairs, lineWithOne9));
    assert.deepEqual(puzzle.line, lineWithOne9);
  }
});

test("the order of the pairs makes no difference", () => {
  const reversedPairs = [...pairs].reverse();
  assert.equal(packPuzzle(reversedPairs, line), packPuzzle(pairs, line));
});

test("packs the first and last possible pairs", () => {
  const blankLine: LineEntry[] = Array(16).fill(null);
  for (const pair of [createPair(3, 3), createPair(5, 84)]) {
    const samePairs: NumberPair[] = Array(8).fill(pair);
    const puzzle = unpackPuzzle(packPuzzle(samePairs, blankLine));
    assert.deepEqual(
      new Set(puzzle.grid),
      new Set([pair.smaller + pair.larger, pair.smaller * pair.larger]),
    );
    assert.deepEqual(puzzle.line, blankLine);
  }
});

test("puts the grid in a new order each time", () => {
  const packedPuzzle = packPuzzle(pairs, line);
  const orders = Array.from({ length: 5 }, () =>
    String(unpackPuzzle(packedPuzzle).grid),
  );
  assert.ok(new Set(orders).size > 1);
});
