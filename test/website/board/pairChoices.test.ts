import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../../src/puzzle/bruteForceSolver.ts";
import { haveSameNumbers } from "../../../src/puzzle/puzzle.ts";
import type { LineEntry, Puzzle } from "../../../src/puzzle/puzzle.ts";
import {
  cellFields,
  clearEntries,
  createBoardFromPuzzle,
  findGivenLine,
} from "../../../src/website/board/board.ts";
import type { Board, CellEntries } from "../../../src/website/board/board.ts";
import {
  findUsedGivenIndexes,
  isFinished,
  layOutPlacedPairs,
  listNumbersToPlace,
  listPairChoices,
  selectPair,
  unpairCell,
} from "../../../src/website/board/pairChoices.ts";
import {
  addPairsToBoard,
  layOutSolution,
} from "../../../src/website/solving/solutionLayout.ts";
import {
  examplePuzzle,
  puzzleOfFours,
  puzzleWithManySolutions,
} from "../../examplePuzzles.ts";

const board = createBoardFromPuzzle(examplePuzzle);
const pairMaking38And336 = { smaller: 14, larger: 24 };
const CELL_WITH_38 = 0;
const CELL_WITH_41 = 8;
const CELL_WITH_336 = 11;

function describeChoices(currentBoard: Board, cellIndex: number): string[] {
  const row = listPairChoices(currentBoard).find(
    (choiceRow) => choiceRow.cellIndex === cellIndex,
  )!;
  return row.choices.map(
    ({ pair, partnerNumber, partnerOperation, state }) =>
      `${partnerNumber} = ${pair.smaller} ${partnerOperation} ` +
      `${pair.larger}: ${state}`,
  );
}

/** Stores the example's grid with another line. */
function createBoardWithLine(line: LineEntry[]): Board {
  return createBoardFromPuzzle({ ...examplePuzzle, line });
}

function enter(cellIndex: number, entries: Partial<CellEntries>): Board {
  const cells = board.cells.map((cell, index) =>
    index === cellIndex ? { ...cell, ...entries } : cell,
  );
  return { ...board, cells };
}

test("lists only partners that are in the grid", () => {
  // 14 would go with 15 as well, but it is not in this grid.
  const puzzle: Puzzle = {
    grid: [15, 16, 8, ...Array(13).fill(499)],
    line: Array(16).fill(null),
  };
  const choices = describeChoices(createBoardFromPuzzle(puzzle), 0);
  assert.deepEqual(choices.sort(), [
    "16 = 1 + 15: unpaired",
    "8 = 3 + 5: unpaired",
  ]);
});

test("leaves out pairs that have no room in the line", () => {
  const lineEndingIn20 = createBoardWithLine([...Array(15).fill(null), 20]);
  assert.deepEqual(describeChoices(lineEndingIn20, CELL_WITH_38), []);

  // 6 and 32 would fit in the example's line, but not once its last blanks are filled in.
  const line = [...examplePuzzle.line.slice(0, 11), 24, 26, 33, 44, 50];
  assert.ok(
    describeChoices(board, CELL_WITH_38).includes("192 = 6 × 32: unpaired"),
  );
  assert.deepEqual(describeChoices(createBoardWithLine(line), CELL_WITH_38), [
    "336 = 14 × 24: unpaired",
  ]);
});

test(
  "never leaves out a pair because of what the player adds " + "to the line",
  () => {
    // The player's 25 is wrong. It takes the blank that 32 needs, along with the 26, 33 and 44.
    const line = [...examplePuzzle.line.slice(0, 11), 25, 26, 33, 44, 50];
    const choices = describeChoices({ ...board, line }, CELL_WITH_38);
    assert.deepEqual(choices.sort(), [
      "192 = 6 × 32: disabled",
      "336 = 14 × 24: unpaired",
      "37 = 1 × 37: disabled",
    ]);

    for (const lineIndex of examplePuzzle.line.keys()) {
      const lineWithMistake = examplePuzzle.line.with(
        lineIndex,
        examplePuzzle.line[lineIndex] ?? 25,
      );
      const rows = listPairChoices({ ...board, line: lineWithMistake });
      const originalRows = listPairChoices(board);
      assert.deepEqual(
        rows.map(({ choices }) => choices.map(({ pair }) => pair)),
        originalRows.map(({ choices }) => choices.map(({ pair }) => pair)),
      );
    }
  },
);

test("a puzzle's line number stops counting when the player changes it", () => {
  const line = examplePuzzle.line.with(1, 7).with(2, null).with(3, 9);
  assert.deepEqual(
    findGivenLine({ ...board, line }),
    examplePuzzle.line.with(1, null).with(2, null),
  );
});

test(
  "keeps a selected pair in the list when the line leaves no " + "room for it",
  () => {
    const pairedBoard = selectPair(board, CELL_WITH_38, pairMaking38And336);
    const { cells } = pairedBoard;
    const lineEndingIn20 = {
      ...createBoardWithLine([...Array(15).fill(null), 20]),
      cells,
    };
    assert.deepEqual(describeChoices(lineEndingIn20, CELL_WITH_38), [
      "336 = 14 × 24: paired",
    ]);
  },
);

test("lists the same pairs however many are selected or solved", () => {
  const listPairs = (currentBoard: Board) =>
    listPairChoices(currentBoard).map(({ choices }) =>
      choices.map(({ pair }) => pair),
    );
  const [solution] = findAllSolutions(examplePuzzle);
  const solvedBoard = addPairsToBoard(board, layOutSolution(solution, board)!);
  assert.deepEqual(listPairs(solvedBoard), listPairs(board));
  assert.deepEqual(
    listPairs(selectPair(board, CELL_WITH_38, pairMaking38And336)),
    listPairs(board),
  );
});

test("disables pairs that have no room once other pairs are selected", () => {
  const CELL_WITH_28 = 3;
  // Only the blanks after the second 8 can hold 12, 14 or 16, so 14 leaves too little room for 12 and 16.
  const twoBlanks = createBoardWithLine([
    2,
    6,
    8,
    8,
    null,
    null,
    18,
    19,
    null,
    21,
    24,
    24,
    26,
    32,
    44,
    50,
  ]);
  assert.ok(
    describeChoices(twoBlanks, CELL_WITH_28).includes(
      "192 = 12 × 16: unpaired",
    ),
  );
  const pairedBoard = selectPair(twoBlanks, CELL_WITH_38, pairMaking38And336);
  assert.ok(
    describeChoices(pairedBoard, CELL_WITH_28).includes(
      "192 = 12 × 16: disabled",
    ),
  );
});

test("a line number left from a deleted pair does not disable others", () => {
  const pairedBoard = selectPair(board, CELL_WITH_41, {
    smaller: 20,
    larger: 21,
  });
  const boardWithoutPair = { ...pairedBoard, cells: board.cells };
  assert.equal(boardWithoutPair.line[8], 20);
  assert.deepEqual(listPairChoices(boardWithoutPair), listPairChoices(board));
});

test("keeps certain line numbers while the line has a wrong number", () => {
  const firstPairedBoard = selectPair(board, CELL_WITH_41, {
    smaller: 20,
    larger: 21,
  });
  const pairedBoard = selectPair(
    firstPairedBoard,
    CELL_WITH_38,
    pairMaking38And336,
  );
  for (const entry of [3, 30, null]) {
    const changedBoard = {
      ...pairedBoard,
      line: pairedBoard.line.with(11, entry),
    };
    assert.equal(unpairCell(changedBoard, CELL_WITH_38).line[8], 20);
  }
});

test("choosing the pairs of one solution never rules it out", () => {
  const manySolutions = createBoardFromPuzzle(puzzleWithManySolutions);
  const solutions = findAllSolutions(puzzleWithManySolutions);
  for (const { placements, line } of solutions) {
    let currentBoard = manySolutions;
    for (const pair of placements) {
      const rows = listPairChoices(currentBoard);
      const row = rows.find(
        ({ gridNumber, choices }) =>
          gridNumber === pair.smaller + pair.larger &&
          choices.some(
            (choice) =>
              choice.state === "unpaired" && haveSameNumbers(choice.pair, pair),
          ),
      );
      assert.ok(row !== undefined);
      currentBoard = selectPair(currentBoard, row.cellIndex, pair);
      currentBoard.line.forEach((entry, index) =>
        assert.ok(entry === null || entry === line[index]),
      );
    }
    assert.deepEqual(currentBoard.line, line);
  }
});

test(
  "selecting a pair fills in both cells and disables their " + "other pairs",
  () => {
    const pairedBoard = selectPair(board, CELL_WITH_38, pairMaking38And336);
    assert.deepEqual(
      cellFields.map((field) => pairedBoard.cells[CELL_WITH_38][field]),
      [38, 14, "+", 24],
    );
    assert.deepEqual(
      cellFields.map((field) => pairedBoard.cells[CELL_WITH_336][field]),
      [336, 14, "×", 24],
    );
    assert.deepEqual(describeChoices(pairedBoard, CELL_WITH_38).sort(), [
      "192 = 6 × 32: disabled",
      "336 = 14 × 24: paired",
      "37 = 1 × 37: disabled",
    ]);
    assert.ok(
      describeChoices(pairedBoard, CELL_WITH_336).includes(
        "38 = 14 + 24: paired",
      ),
    );
  },
);

test(
  "unpairing from either cell undoes the selection, " + "including the line",
  () => {
    const pairMaking41And420 = { smaller: 20, larger: 21 };
    const pairedBoard = selectPair(board, CELL_WITH_41, pairMaking41And420);
    assert.equal(pairedBoard.line[8], 20);
    assert.deepEqual(unpairCell(pairedBoard, CELL_WITH_41), board);
    assert.deepEqual(unpairCell(pairedBoard, 4), board);
  },
);

test("follows what the player types in the grid", () => {
  const finished = enter(CELL_WITH_38, {
    firstOperand: 24,
    operation: "+",
    secondOperand: 14,
  });
  assert.ok(
    describeChoices(finished, CELL_WITH_38).includes("336 = 14 × 24: paired"),
  );
  assert.ok(
    describeChoices(finished, CELL_WITH_336).includes("38 = 14 + 24: paired"),
  );

  const started = enter(CELL_WITH_38, { firstOperand: 24 });
  assert.ok(
    describeChoices(started, CELL_WITH_38).includes("336 = 14 × 24: unpaired"),
  );
  assert.ok(
    describeChoices(started, CELL_WITH_38).includes("192 = 6 × 32: disabled"),
  );
});

test("pairs up copies of the same number one at a time", () => {
  let fours = createBoardFromPuzzle(puzzleOfFours);
  for (let cellIndex = 0; cellIndex < 16; cellIndex += 2) {
    assert.deepEqual(describeChoices(fours, cellIndex), [
      "4 = 2 × 2: unpaired",
    ]);
    fours = selectPair(fours, cellIndex, { smaller: 2, larger: 2 });
  }
  assert.ok(
    listPairChoices(fours).every(
      ({ choices }) => choices[0].state === "paired",
    ),
  );
  assert.deepEqual(fours.line, Array(16).fill(2));
});

/** Fills in the whole board from the puzzle's first solution. */
function finish(puzzle: Puzzle): Board {
  const emptyBoard = createBoardFromPuzzle(puzzle);
  const [solution] = findAllSolutions(puzzle);
  return addPairsToBoard(emptyBoard, layOutSolution(solution, emptyBoard)!);
}

test("a pair is laid out where the player has put it", () => {
  assert.deepEqual(layOutPlacedPairs(board), []);
  const started = enter(CELL_WITH_38, {
    firstOperand: 24,
    operation: "+",
    secondOperand: 14,
  });
  // The puzzle's own line has a 24, but the player has not added the 14 yet.
  assert.deepEqual(layOutPlacedPairs(started), [
    {
      ...pairMaking38And336,
      sumCell: CELL_WITH_38,
      productCell: CELL_WITH_336,
      lineIndexes: [examplePuzzle.line.indexOf(24)],
    },
  ]);
});

test("a pair's numbers are still to place until they are in the line", () => {
  assert.deepEqual(listNumbersToPlace(board), []);
  // Both of this pair's cells show its numbers, but the line only needs them once. It starts with a 24.
  const paired = selectPair(
    createBoardWithLine(examplePuzzle.line),
    CELL_WITH_38,
    pairMaking38And336,
  );
  assert.deepEqual(listNumbersToPlace(paired), [14]);
  const line = paired.line.with(5, 14);
  assert.deepEqual(listNumbersToPlace({ ...paired, line }), []);
  assert.deepEqual(listNumbersToPlace(finish(examplePuzzle)), []);
});

test("numbers with no pair in the grid are still to place as well", () => {
  // The line already has a 19, but only one.
  const impossiblePair = enter(CELL_WITH_38, {
    firstOperand: 19,
    operation: "+",
    secondOperand: 19,
  });
  assert.deepEqual(listNumbersToPlace(impossiblePair), [19]);
  const wrongSum = enter(CELL_WITH_41, {
    firstOperand: 300,
    operation: "+",
    secondOperand: 7,
  });
  assert.deepEqual(listNumbersToPlace(wrongSum), [7, 300]);
  const halfFinished = enter(CELL_WITH_38, { secondOperand: 5 });
  assert.deepEqual(listNumbersToPlace(halfFinished), [5]);
});

test("the grid uses the puzzle's line numbers even when it is wrong", () => {
  const placeOf19 = examplePuzzle.line.indexOf(19);
  const placeOf24 = examplePuzzle.line.indexOf(24);
  assert.deepEqual(findUsedGivenIndexes(board), []);
  const paired = selectPair(board, CELL_WITH_38, pairMaking38And336);
  assert.deepEqual(findUsedGivenIndexes(paired), [placeOf24]);
  const withoutPartner = enter(CELL_WITH_38, {
    firstOperand: 19,
    operation: "+",
    secondOperand: 19,
  });
  assert.deepEqual(findUsedGivenIndexes(withoutPartner), [placeOf19]);
  const halfFinished = enter(CELL_WITH_41, { secondOperand: 24 });
  assert.deepEqual(findUsedGivenIndexes(halfFinished), [placeOf24]);
  // The player's own line numbers are not the puzzle's.
  const line = board.line.with(5, 14);
  assert.deepEqual(findUsedGivenIndexes({ ...paired, line }), [placeOf24]);
});

test("pairs that share a number each have their own copy in the line", () => {
  const lineIndexes = layOutPlacedPairs(finish(puzzleOfFours)).flatMap(
    (pair) => pair.lineIndexes,
  );
  assert.equal(new Set(lineIndexes).size, 16);
});

test("a pair uses the puzzle's copy of a number before the player's", () => {
  const startedBoard = createBoardWithLine([null, 14, ...Array(14).fill(null)]);
  const line = [14, 14, 24, ...Array(13).fill(null)];
  const { cells } = enter(CELL_WITH_38, {
    firstOperand: 14,
    operation: "+",
    secondOperand: 24,
  });
  const [pair] = layOutPlacedPairs({ ...startedBoard, cells, line });
  assert.deepEqual(pair.lineIndexes, [1, 2]);
});

test("a board is finished only when every cell is right", () => {
  const puzzles = [examplePuzzle, puzzleOfFours, puzzleWithManySolutions];
  for (const puzzle of puzzles) {
    const finished = finish(puzzle);
    assert.ok(isFinished(finished));
    assert.ok(!isFinished(createBoardFromPuzzle(puzzle)));
    for (const lineIndex of finished.line.keys()) {
      const { line } = finished;
      assert.ok(!isFinished({ ...finished, line: line.with(lineIndex, null) }));
      assert.ok(!isFinished({ ...finished, line: line.with(lineIndex, 99) }));
    }
    for (const [cellIndex, cell] of finished.cells.entries()) {
      for (const change of [{ operation: null }, { firstOperand: 99 }]) {
        const cells = finished.cells.with(cellIndex, { ...cell, ...change });
        assert.ok(!isFinished({ ...finished, cells }));
      }
    }
  }
});

test("clearing the entries leaves only the puzzle", () => {
  const solvedBoard = { ...finish(examplePuzzle), wasSolvedBySite: true };
  assert.deepEqual(clearEntries(solvedBoard), {
    ...board,
    wasSolvedBySite: false,
  });
});
