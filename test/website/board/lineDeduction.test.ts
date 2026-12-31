import assert from "node:assert/strict";
import { test } from "node:test";
import type { LineEntry } from "../../../src/puzzle/puzzle.ts";
import {
  fillCertainBlanks,
  findRangeBetweenNeighbours,
} from "../../../src/website/board/lineDeduction.ts";
import { createSeededRandom } from "../../seededRandom.ts";

test(
  "a place in the line can hold anything between the nearest numbers on " +
    "either side",
  () => {
    const line = [null, 6, null, 9, null, 21, null];
    assert.deepEqual(findRangeBetweenNeighbours(line, 0), {
      lowest: 1,
      highest: 6,
    });
    assert.deepEqual(findRangeBetweenNeighbours(line, 2), {
      lowest: 6,
      highest: 9,
    });
    assert.deepEqual(findRangeBetweenNeighbours(line, 6), {
      lowest: 21,
      highest: Infinity,
    });
    // The number already there does not limit what can replace it.
    assert.deepEqual(findRangeBetweenNeighbours(line, 3), {
      lowest: 6,
      highest: 21,
    });
  },
);

test("fills in a blank that is the only place for a number", () => {
  assert.deepEqual(fillCertainBlanks([6, null, 21], [20]), [6, 20, 21]);
});

test("leaves a number out while it could go in more than one blank", () => {
  assert.deepEqual(fillCertainBlanks([6, null, null, 21], [20]), [
    6,
    null,
    null,
    21,
  ]);
  assert.deepEqual(fillCertainBlanks([null, 8, null], [8, 8]), [null, 8, null]);
});

test("places another copy of a number next to the one in the line", () => {
  assert.deepEqual(fillCertainBlanks([6, null, null, 21], [6, 6]), [
    6,
    6,
    null,
    21,
  ]);
  assert.deepEqual(fillCertainBlanks([6, null, null, 21], [21, 21]), [
    6,
    null,
    21,
    21,
  ]);
});

test("places 1 at the start, because nothing is lower", () => {
  assert.deepEqual(fillCertainBlanks([null, null, 8], [1]), [1, null, 8]);
});

test("fills in neighbouring blanks once all of their numbers are known", () => {
  assert.deepEqual(
    fillCertainBlanks([6, null, null, 21], [20, 10]),
    [6, 10, 20, 21],
  );
});

test("does not repeat a number that is already in the line", () => {
  assert.deepEqual(fillCertainBlanks([6, null, 21], [6, 21]), [6, null, 21]);
});

test("leaves the line alone when the numbers cannot all fit", () => {
  assert.deepEqual(fillCertainBlanks([6, null, 21, null], [10, 20]), [
    6,
    null,
    21,
    null,
  ]);
});

const HIGHEST_NUMBER = 5;

/** Lists every ascending line that agrees with the entries. */
function listPossibleLines(line: LineEntry[], lowest = 1): number[][] {
  if (line.length === 0) {
    return [[]];
  }
  const [entry, ...laterEntries] = line;
  const possibleLines: number[][] = [];
  for (let number = lowest; number <= HIGHEST_NUMBER; number++) {
    if (entry === null || entry === number) {
      const laterLines = listPossibleLines(laterEntries, number);
      possibleLines.push(
        ...laterLines.map((laterLine) => [number, ...laterLine]),
      );
    }
  }
  return possibleLines;
}

function includesAll(line: number[], numbers: number[]): boolean {
  const countCopies = (list: number[], number: number) =>
    list.filter((other) => other === number).length;
  return numbers.every(
    (number) => countCopies(line, number) >= countCopies(numbers, number),
  );
}

test("fills in exactly what every possible line agrees on", () => {
  const random = createSeededRandom(1);
  const pickNumber = () => 1 + Math.floor(random() * HIGHEST_NUMBER);
  for (let round = 0; round < 2000; round++) {
    const fullLine = Array.from({ length: 6 }, pickNumber).sort();
    const line = fullLine.map((number) => (random() < 0.6 ? null : number));
    const numbers = fullLine.filter(() => random() < 0.5);
    const possibleLines = listPossibleLines(line).filter((possibleLine) =>
      includesAll(possibleLine, numbers),
    );

    fillCertainBlanks(line, numbers).forEach((filledEntry, index) => {
      const isCertain = possibleLines.every(
        (possibleLine) => possibleLine[index] === possibleLines[0][index],
      );
      if (filledEntry !== null) {
        assert.ok(isCertain && filledEntry === possibleLines[0][index]);
      } else {
        // The highest number is only a limit of this test, and other certain numbers may not have been selected.
        const certainNumber = isCertain ? possibleLines[0][index] : null;
        const isOnlyCertainHere = certainNumber === HIGHEST_NUMBER;
        const missingCount = numbers.filter(
          (number) => number === certainNumber,
        ).length;
        const givenCount = line.filter(
          (entry) => entry === certainNumber,
        ).length;
        assert.ok(
          certainNumber === null ||
            isOnlyCertainHere ||
            missingCount <= givenCount,
        );
      }
    });
  }
});
