import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cellFields,
  createEmptyBoard,
} from "../../../src/website/board/board.ts";
import type {
  BoardCell,
  CellEntries,
} from "../../../src/website/board/board.ts";
import {
  changeOperation,
  changeOperationAndOtherOperand,
  deleteFromCell,
  typeInCell,
} from "../../../src/website/board/cellDeduction.ts";

const [emptyCell] = createEmptyBoard().cells;

function typeInOrder(
  entries: Partial<CellEntries>,
  startingCell: BoardCell = emptyCell,
): BoardCell {
  const typedFields = Object.keys(entries) as (keyof CellEntries)[];
  return typedFields.reduce(
    (cell, field) => typeInCell(cell, field, entries[field]!),
    startingCell,
  );
}

function listEntries(cell: BoardCell) {
  return cellFields.map((field) => cell[field]);
}

test("works out the other operand", () => {
  assert.deepEqual(
    listEntries(
      typeInOrder({ gridNumber: 15, operation: "+", firstOperand: 3 }),
    ),
    [15, 3, "+", 12],
  );
  assert.deepEqual(
    listEntries(
      typeInOrder({ gridNumber: 15, operation: "×", secondOperand: 3 }),
    ),
    [15, 5, "×", 3],
  );
});

test("works out the operation", () => {
  const cell = typeInOrder({
    gridNumber: 24,
    firstOperand: 6,
    secondOperand: 4,
  });
  assert.deepEqual(listEntries(cell), [24, 6, "×", 4]);
});

test("works out the grid number", () => {
  const cell = typeInOrder({
    firstOperand: 6,
    operation: "×",
    secondOperand: 7,
  });
  assert.deepEqual(listEntries(cell), [42, 6, "×", 7]);
});

test(
  "works out the operation and the other operand when only one operation " +
    "is possible",
  () => {
    assert.deepEqual(
      listEntries(typeInOrder({ gridNumber: 15, firstOperand: 4 })),
      [15, 4, "+", 11],
    );
  },
);

test("leaves blanks that could be filled in more than one way", () => {
  assert.deepEqual(
    listEntries(typeInOrder({ gridNumber: 15, firstOperand: 3 })),
    [15, 3, null, null],
  );
  assert.deepEqual(
    listEntries(typeInOrder({ gridNumber: 15, operation: "+" })),
    [15, null, "+", null],
  );
});

test("leaves blanks that cannot be filled in at all", () => {
  assert.deepEqual(
    listEntries(
      typeInOrder({ gridNumber: 15, operation: "×", firstOperand: 4 }),
    ),
    [15, 4, "×", null],
  );
  const tooLarge = typeInOrder({
    firstOperand: 500,
    operation: "×",
    secondOperand: 500,
  });
  assert.deepEqual(listEntries(tooLarge), [null, 500, "×", 500]);
});

test("works everything out again after each digit", () => {
  const afterOneDigit = typeInOrder({
    gridNumber: 150,
    operation: "+",
    firstOperand: 1,
  });
  assert.deepEqual(listEntries(afterOneDigit), [150, 1, "+", 149]);
  assert.deepEqual(
    listEntries(typeInOrder({ firstOperand: 12 }, afterOneDigit)),
    [150, 12, "+", 138],
  );
});

test("does not fill anything in after deleting", () => {
  const cell = typeInOrder({ gridNumber: 15, operation: "+", firstOperand: 3 });
  assert.deepEqual(listEntries(deleteFromCell(cell, "secondOperand", 1)), [
    15,
    3,
    "+",
    1,
  ]);
  assert.deepEqual(listEntries(deleteFromCell(cell, "secondOperand", null)), [
    15,
    3,
    "+",
    null,
  ]);
  assert.deepEqual(listEntries(deleteFromCell(cell, "gridNumber", null)), [
    null,
    3,
    "+",
    12,
  ]);
});

test("changing the sign leaves the numbers alone", () => {
  const plusCell = typeInOrder({ gridNumber: 38, firstOperand: 18 });
  assert.deepEqual(listEntries(plusCell), [38, 18, "+", 20]);
  const timesCell = changeOperation(plusCell, "×");
  assert.deepEqual(listEntries(timesCell), [38, 18, "×", 20]);
  const blankCell = changeOperation(timesCell, null);
  assert.deepEqual(listEntries(blankCell), [38, 18, null, 20]);
  assert.deepEqual(listEntries(changeOperation(blankCell, "+")), [
    38,
    18,
    "+",
    20,
  ]);
});

test("changing the sign after an operand works out the other operand", () => {
  // 24 could be 3 + 21 or 3 × 8, so typing the 3 is not enough.
  const typedCell = typeInOrder({ gridNumber: 24, firstOperand: 3 });
  assert.deepEqual(listEntries(typedCell), [24, 3, null, null]);
  const press = (cell: BoardCell, operation: "+" | "×" | null) =>
    changeOperationAndOtherOperand(cell, operation, "firstOperand");
  const plusCell = press(typedCell, "+");
  assert.deepEqual(listEntries(plusCell), [24, 3, "+", 21]);
  const timesCell = press(plusCell, "×");
  assert.deepEqual(listEntries(timesCell), [24, 3, "×", 8]);
  assert.deepEqual(listEntries(press(timesCell, null)), [24, 3, null, null]);
  // Another number keeps the sign and works out its partner again.
  const retypedCell = typeInCell(timesCell, "firstOperand", 4);
  assert.deepEqual(listEntries(retypedCell), [24, 4, "×", 6]);
});

test("changing the sign only takes out a number that was worked out", () => {
  const press = (cell: BoardCell, operation: "+" | "×") =>
    changeOperationAndOtherOperand(cell, operation, "secondOperand");
  const deducedCell = typeInOrder({ gridNumber: 24, secondOperand: 5 });
  assert.deepEqual(listEntries(deducedCell), [24, 19, "+", 5]);
  const clearedCell = press(deducedCell, "×");
  assert.deepEqual(listEntries(clearedCell), [24, null, "×", 5]);
  const typedCell = { ...deducedCell, deducedFields: [] };
  assert.deepEqual(listEntries(press(typedCell, "×")), [24, 19, "×", 5]);
});

test(
  "keeps an entry that was worked out once the player types " + "it as well",
  () => {
    const deducedCell = typeInOrder({ gridNumber: 38, firstOperand: 18 });
    assert.deepEqual(listEntries(deducedCell), [38, 18, "+", 20]);
    const confirmedCell = typeInOrder(
      { operation: "+", secondOperand: 21 },
      deducedCell,
    );
    assert.deepEqual(listEntries(confirmedCell), [38, 18, "+", 21]);
  },
);
