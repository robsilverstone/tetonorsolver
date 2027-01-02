import assert from "node:assert/strict";
import { test } from "node:test";
import { findAllSolutions } from "../../../src/puzzle/bruteForceSolver.ts";
import { usesGridNumber } from "../../../src/puzzle/puzzle.ts";
import type { Puzzle } from "../../../src/puzzle/puzzle.ts";
import {
  calculate,
  createBoardFromPuzzle,
  createEmptyBoard,
  isComplete,
  isStillOnBoard,
} from "../../../src/website/board/board.ts";
import type {
  Board,
  BoardCell,
  CellEntries,
} from "../../../src/website/board/board.ts";
import {
  checkBoard,
  findCorrectNumber,
} from "../../../src/website/solving/boardChecker.ts";
import {
  explainSolvedBoard,
  findProblemWithPuzzle,
  solveBoard,
} from "../../../src/website/solving/boardSolver.ts";
import { findHint } from "../../../src/website/solving/hintWriter.ts";
import type { SolvedBoard } from "../../../src/website/solving/boardSolver.ts";
import type {
  Hint,
  HintPart,
} from "../../../src/website/solving/hintWriter.ts";
import {
  explanationPuzzles,
  techniquePuzzles,
} from "../../../src/website/devPuzzles/devPuzzles.ts";
import type { TechniquePuzzle } from "../../../src/website/devPuzzles/devPuzzles.ts";
import {
  addPairsToBoard,
  countClashes,
  layOutSolution,
  layOutStage,
} from "../../../src/website/solving/solutionLayout.ts";
import type { Clashes } from "../../../src/website/solving/solutionLayout.ts";
import type { SolutionStage } from "../../../src/website/solving/solutionPath.ts";
import {
  addSolutionToBoard,
  listShownPairs,
} from "../../../src/website/solving/solutionView.ts";
import { haveSameEntries } from "../../../src/website/board/undoHistory.ts";
import {
  examplePuzzle,
  exampleSolutionLine,
  puzzleOfFours,
  puzzleWithManySolutions,
  puzzleWithNoSolution,
  puzzleWithTwo60s,
} from "../../examplePuzzles.ts";
import { describePuzzle, puzzleCollection } from "../../puzzleCollection.ts";
import { createSeededRandom } from "../../seededRandom.ts";

function createBoard(
  puzzle: Puzzle,
  entriesByCell: Record<number, Partial<CellEntries>> = {},
): Board {
  const board = createBoardFromPuzzle(puzzle);
  const cells = board.cells.map((cell, index) => ({
    ...cell,
    ...entriesByCell[index],
  }));
  return { ...board, cells };
}

function findExplanationPuzzle(name: string): Puzzle {
  return explanationPuzzles.find((puzzle) => puzzle.name === name)!;
}

function findTechniquePuzzle(name: string): TechniquePuzzle {
  return techniquePuzzles.find((puzzle) => puzzle.name === name)!;
}

function solveSuccessfully(board: Board): SolvedBoard {
  const result = solveBoard(board);
  assert.ok(!("problem" in result));
  return result;
}

function explainFirstSolution(board: Board): SolutionStage[] {
  return explainSolvedBoard(board, solveSuccessfully(board).solutions, 0);
}

function findHintSuccessfully(board: Board): Hint {
  const result = findHint(board);
  assert.ok("parts" in result);
  return result;
}

/** For hints that have only one part. */
function findOnlyHintPart(board: Board): HintPart {
  const { introduction, parts } = findHintSuccessfully(board);
  assert.equal(introduction, null);
  assert.equal(parts.length, 1);
  return parts[0];
}

function checkSuccessfully(board: Board): Clashes {
  const result = checkBoard(board);
  assert.ok(!("problem" in result));
  return result.clashes;
}

function finishByChecking(board: Board): Board | null {
  const result = checkBoard(board);
  assert.ok(!("problem" in result));
  return result.finishedBoard;
}

/** Fills in the small numbers from the first solution, but leaves the signs and the line alone. */
function fillInSmallNumbers(board: Board): Board {
  const [solution] = solveSuccessfully(board).solutions;
  const solvedBoard = addPairsToBoard(board, solution);
  const cells = solvedBoard.cells.map((cell) => ({ ...cell, operation: null }));
  return { ...board, cells };
}

/** Lists the small cells that clash, each with its place in the grid. */
function listWrongCells(board: Board): string[] {
  return checkSuccessfully(board).fieldsByCell.flatMap((fields, cellIndex) =>
    fields.map((field) => `${cellIndex} ${field}`),
  );
}

function assertSolved(startingBoard: Board, solvedBoard: Board): void {
  assert.ok(isStillOnBoard(startingBoard, solvedBoard));
  const completeCells = solvedBoard.cells.filter(isComplete);
  assert.equal(completeCells.length, 16);
  for (const {
    gridNumber,
    firstOperand,
    operation,
    secondOperand,
  } of completeCells) {
    assert.equal(calculate(firstOperand, operation, secondOperand), gridNumber);
  }
  const sumCells = completeCells.filter(({ operation }) => operation === "+");
  const pairNumbers = sumCells.flatMap(({ firstOperand, secondOperand }) => [
    firstOperand,
    secondOperand,
  ]);
  assert.deepEqual(
    pairNumbers.sort((first, second) => first - second),
    solvedBoard.line,
  );
}

test("solving fills in the whole board", () => {
  const board = createBoard(examplePuzzle);
  const { solutions } = solveSuccessfully(board);
  assert.equal(solutions.length, 1);
  const solvedBoard = addPairsToBoard(board, solutions[0]);
  assertSolved(board, solvedBoard);
  assert.deepEqual(solvedBoard.line, exampleSolutionLine);
});

test("solving finds every solution", () => {
  for (const puzzle of [puzzleOfFours, puzzleWithManySolutions]) {
    const board = createBoard(puzzle);
    const { solutions } = solveSuccessfully(board);
    solutions.forEach((solution) =>
      assertSolved(board, addPairsToBoard(board, solution)),
    );
  }
});

test("solving keeps to what the player has filled in", () => {
  // There are two 9s in the grid, so these decide which of them is 4 + 5 and which way round it goes.
  const nines = [4, 12];
  for (const cellIndex of nines) {
    const board = createBoard(puzzleWithManySolutions, {
      [cellIndex]: { firstOperand: 5, operation: "+" },
    });
    const { solutions } = solveSuccessfully(board);
    assert.ok(solutions.length > 0);
    solutions.forEach((solution) =>
      assertSolved(board, addPairsToBoard(board, solution)),
    );
  }
});

test("the steps are the same whatever the player has filled in", () => {
  const board = createBoard(examplePuzzle);
  const everyStep = explainFirstSolution(board);
  assert.equal(everyStep.length, 8);

  const { solutions } = solveSuccessfully(board);
  const pairOnly = createBoard(examplePuzzle, {
    1: { firstOperand: 50, operation: "×", secondOperand: 10 },
  });
  const halfFinishedCalculation = createBoard(examplePuzzle, {
    0: { firstOperand: 14 },
  });
  const finishedLine = { ...board, line: exampleSolutionLine };
  const finishedBoard = addPairsToBoard(board, solutions[0]);
  for (const startedBoard of [
    pairOnly,
    halfFinishedCalculation,
    finishedLine,
    finishedBoard,
  ]) {
    assert.deepEqual(explainFirstSolution(startedBoard), everyStep);
  }
});

test("the steps mention solutions that the player has ruled out", () => {
  const board = createBoard(puzzleWithManySolutions);
  const { solutions } = solveSuccessfully(board);
  for (const [solutionIndex, solution] of solutions.entries()) {
    const finishedBoard = addPairsToBoard(board, solution);
    assert.equal(solveSuccessfully(finishedBoard).solutions.length, 1);
    assert.deepEqual(
      explainFirstSolution(finishedBoard),
      explainSolvedBoard(board, solutions, solutionIndex),
    );
  }
});

test("line numbers left from a deleted pair do not get in the way", () => {
  const board = createBoard(examplePuzzle);
  const line = board.line.with(8, 21);
  const boardWithLeftover = { ...board, line, deducedLineIndexes: [8] };
  const { solutions } = solveSuccessfully(boardWithLeftover);
  assert.deepEqual(
    addPairsToBoard(boardWithLeftover, solutions[0]).line,
    exampleSolutionLine,
  );
});

test("every step can be shown on the board", () => {
  for (const puzzle of [examplePuzzle, puzzleWithManySolutions]) {
    const board = createBoard(puzzle);
    const { solutions } = solveSuccessfully(board);
    for (const { placedSoFar } of explainSolvedBoard(board, solutions, 0)) {
      const stage = layOutStage(placedSoFar, solutions[0]);
      const usedCells = stage.flatMap(({ sumCell, productCell }) => [
        sumCell,
        productCell,
      ]);
      assert.equal(new Set(usedCells).size, placedSoFar.length * 2);
      const filledCells = addPairsToBoard(board, stage).cells.filter(
        isComplete,
      );
      assert.equal(filledCells.length, placedSoFar.length * 2);
    }
  }
});

test("the newest pair is shown in the line unless its numbers are held", () => {
  for (const puzzle of [examplePuzzle, puzzleWithTwo60s, puzzleOfFours]) {
    const board = createBoard(puzzle);
    const { solutions } = solveSuccessfully(board);
    const stages = explainSolvedBoard(board, solutions, 0);
    for (const [stageIndex, { explanation }] of stages.entries()) {
      const view = {
        solutions,
        solutionIndex: 0,
        stages,
        stageIndex,
        highlightedStepIndex: stageIndex,
        tappedPair: null,
      };
      const shownBoard = addSolutionToBoard(view, board);
      const newestPair = listShownPairs(view, shownBoard).at(-1)!;
      const notes = explanation.lineNotes.join(" ");
      const oneNumberShown = notes.includes("do not have enough") ? 1 : 2;
      const shownCount = notes.includes("cannot be sure") ? 0 : oneNumberShown;
      assert.equal(newestPair.lineIndexes.length, shownCount);
      assert.ok(
        newestPair.lineIndexes.every((index) =>
          [newestPair.smaller, newestPair.larger].includes(
            shownBoard.line[index]!,
          ),
        ),
      );
    }
  }
});

test("a step shows only what is known by then, whatever was filled in", () => {
  const board = createBoard(examplePuzzle);
  const { solutions } = solveSuccessfully(board);
  const stages = explainSolvedBoard(board, solutions, 0);
  const finishedBoard = addPairsToBoard(board, solutions[0]);
  for (const [stageIndex, stage] of stages.entries()) {
    const view = {
      solutions,
      solutionIndex: 0,
      stages,
      stageIndex,
      highlightedStepIndex: stageIndex,
      tappedPair: null,
    };
    const shownBoard = addSolutionToBoard(view, finishedBoard);
    assert.deepEqual(shownBoard, addSolutionToBoard(view, board));
    const filledCells = shownBoard.cells.filter(isComplete);
    assert.equal(filledCells.length, (stageIndex + 1) * 2);
    assert.deepEqual(shownBoard.line, stage.line);
  }
});

test("solving replaces whatever the player has wrong", () => {
  const board = createBoard(examplePuzzle);
  const boardsWithMistakes = [
    // A calculation that does not make its grid number, and one that does.
    createBoard(examplePuzzle, {
      0: { firstOperand: 18, operation: "+", secondOperand: 21 },
    }),
    createBoard(examplePuzzle, {
      0: { firstOperand: 18, operation: "+", secondOperand: 20 },
    }),
    createBoard(examplePuzzle, {
      0: { firstOperand: 99 },
      1: { operation: "+" },
      5: { secondOperand: 1 },
    }),
    { ...board, line: examplePuzzle.line.with(8, 21) },
    // One of the puzzle's own numbers changed, and another removed.
    { ...board, line: examplePuzzle.line.with(1, 7).with(2, null) },
  ];
  for (const boardWithMistakes of boardsWithMistakes) {
    const { correctBoard, solutions } = solveSuccessfully(boardWithMistakes);
    assert.equal(solutions.length, 1);
    const solvedBoard = addPairsToBoard(correctBoard, solutions[0]);
    assertSolved(board, solvedBoard);
    assert.deepEqual(solvedBoard.line, exampleSolutionLine);
    assert.deepEqual(
      explainSolvedBoard(correctBoard, solutions, 0).map(({ title }) => title),
      explainFirstSolution(board).map(({ title }) => title),
    );
  }
});

test("solving keeps what the player has right beside a mistake", () => {
  const board = createBoard(examplePuzzle, {
    0: { firstOperand: 99 },
    1: { firstOperand: 50, operation: "×", secondOperand: 10 },
  });
  const { correctBoard } = solveSuccessfully(board);
  assert.equal(correctBoard.cells[0].firstOperand, null);
  assert.equal(correctBoard.cells[1].firstOperand, 50);
  assert.equal(correctBoard.cells[1].secondOperand, 10);
});

test("a hint only points out mistakes until they are gone", () => {
  const messagesByBoard: [Board, string][] = [
    [
      createBoard(examplePuzzle, { 0: { firstOperand: 99 } }),
      "This cell is not filled in correctly.",
    ],
    [
      createBoard(examplePuzzle, {
        0: { firstOperand: 99 },
        2: { firstOperand: 98 },
      }),
      "These cells are not filled in correctly.",
    ],
  ];
  for (const [board, message] of messagesByBoard) {
    const clashes = checkSuccessfully(board);
    assert.deepEqual(findHint(board), { clashes, message });
  }
});

test("explains what is wrong when a board cannot be solved", () => {
  const problemsByBoard: [Board, RegExp][] = [
    [createEmptyBoard(), /Fill in all 16 large numbers/],
    [createBoard(puzzleWithNoSolution), /This puzzle has no solution/],
    [
      createBoard({ ...examplePuzzle, line: [9, 6, ...Array(14).fill(null)] }),
      /ascending order/,
    ],
  ];
  for (const [board, expectedProblem] of problemsByBoard) {
    for (const result of [solveBoard(board), findHint(board)]) {
      assert.ok("problem" in result);
      assert.match(result.problem, expectedProblem);
    }
  }
});

test("checks a puzzle before it is stored", () => {
  assert.equal(findProblemWithPuzzle(createBoard(examplePuzzle)), null);
  assert.equal(
    findProblemWithPuzzle(createBoard(puzzleWithManySolutions)),
    null,
  );
  assert.match(
    findProblemWithPuzzle(createBoard(puzzleWithNoSolution))!.problem,
    /This puzzle has no solution/,
  );
  assert.match(
    findProblemWithPuzzle(createEmptyBoard())!.problem,
    /Fill in all 16 large numbers/,
  );
});

test("a hint points to a grid number without giving its pair", () => {
  const board = createBoard(findTechniquePuzzle("One step ahead"));
  assert.deepEqual(findOnlyHintPart(board), {
    question:
      "What could this grid number pair with? If you tried each pair in " +
      "turn, what would it do to the options of other grid numbers?",
    gridNumber: 12,
    lineIndexes: [],
  });
});

test("a hint asks about the technique that finds the next pair", () => {
  const board = createBoard(findTechniquePuzzle("Closed group of 2"));
  assert.deepEqual(findOnlyHintPart(board), {
    question:
      "Check how many items this grid number can pair with. Do any grid " +
      "numbers share the same few partners?",
    gridNumber: 7,
    lineIndexes: [],
  });
});

test("a hint takes each thing in turn before the pair that it leads to", () => {
  const n = null;
  const board = createBoard({
    grid: [100, 20, 98, 10, 20, 17, 7, 6, 9, 6, 8, 21, 99, 9, 7, 70],
    line: [n, n, n, 3, n, n, 7, 7, n, n, n, n, 10, n, n, n],
  });
  const { solutions } = solveSuccessfully(board);
  const stages = explainSolvedBoard(board, solutions, 0);
  const pairsSoFar = stages.slice(0, 2).map(({ placed }) => placed);
  const { introduction, parts } = findHintSuccessfully(
    addPairsToBoard(board, layOutStage(pairsSoFar, solutions[0])),
  );
  assert.equal(
    introduction,
    "The next step needs a few stages of logic at once.",
  );
  assert.deepEqual(parts, [
    {
      question:
        "What could this grid number pair with? If you tried each pair in " +
        "turn, what would it do to the options of other grid numbers?",
      gridNumber: 9,
      lineIndexes: [],
    },
    {
      question: "Then do any grid numbers share the same few partners?",
      gridNumber: null,
      lineIndexes: [],
    },
    {
      question: "Then what pairs could use this bottom strip number?",
      gridNumber: null,
      lineIndexes: [3],
    },
  ]);
});

test("a hint about a chain includes the technique that it needs", () => {
  const n = null;
  const board = createBoard({
    grid: [80, 72, 30, 10, 11, 45, 21, 200, 450, 108, 21, 18, 24, 81, 22, 18],
    line: [n, 4, n, n, n, n, n, 9, 9, n, n, n, n, 18, n, n],
  });
  const { parts } = findHintSuccessfully(board);
  assert.deepEqual(parts.slice(1), [
    {
      question: "Then do any grid numbers share the same few partners?",
      gridNumber: null,
      lineIndexes: [],
    },
    {
      question: "Then what pairs could use this bottom strip number?",
      gridNumber: null,
      lineIndexes: [13],
    },
  ]);
});

test("a hint uses the technique that is being showcased", () => {
  const puzzle = findTechniquePuzzle("Odd group: leaves 5");
  const board = createBoard(puzzle);
  const askWith = (showcasedTechnique?: string) =>
    findOnlyHintPart({ ...board, showcasedTechnique }).question;
  const wording = /leave another number with no partner/;
  assert.match(askWith(puzzle.name), wording);
  assert.doesNotMatch(askWith(), wording);
});

test("a hint does not ask about pairs that the table already disables", () => {
  // 96 could go with 28, 35 or 20, but 35 is taken and there is no room for 12 between 10 and 15.
  const puzzle: Puzzle = {
    grid: [75, 28, 96, 60, 150, 90, 32, 34, 216, 35, 240, 20, 19, 32, 33, 12],
    line: [
      null,
      null,
      4,
      null,
      null,
      null,
      null,
      null,
      null,
      10,
      15,
      null,
      24,
      null,
      null,
      null,
    ],
  };
  const board = createBoard(puzzle, {
    4: { firstOperand: 5, operation: "×", secondOperand: 30 },
    9: { firstOperand: 5, operation: "+", secondOperand: 30 },
    10: { firstOperand: 10, operation: "×", secondOperand: 24 },
  });
  assert.deepEqual(findOnlyHintPart(board), {
    question: "What could this grid number pair with?",
    gridNumber: 96,
    lineIndexes: [],
  });
});

test("a hint takes account of a half-finished calculation", () => {
  // The 14 leaves 336 as the only partner for 38.
  const board = createBoard(examplePuzzle, {
    0: { firstOperand: 14 },
    1: { firstOperand: 10, operation: "×", secondOperand: 50 },
    14: { firstOperand: 18, operation: "×", secondOperand: 19 },
  });
  assert.deepEqual(findOnlyHintPart(board), {
    question: "What could this grid number pair with?",
    gridNumber: 38,
    lineIndexes: [],
  });
});

test("a hint can point to the line", () => {
  const board = createBoard(examplePuzzle, {
    1: { firstOperand: 10, operation: "×", secondOperand: 50 },
    14: { firstOperand: 18, operation: "×", secondOperand: 19 },
  });
  const { question, gridNumber, lineIndexes } = findOnlyHintPart(board);
  assert.equal(question, "What pairs could use this bottom strip number?");
  assert.equal(gridNumber, null);
  assert.deepEqual(
    lineIndexes.map((lineIndex) => examplePuzzle.line[lineIndex]),
    [21],
  );
});

/** Every collected puzzle with one solution, and the steps to it. */
const explainedPuzzles = puzzleCollection
  .filter(({ solutionCount }) => solutionCount === 1)
  .map((puzzle) => {
    const board = createBoardFromPuzzle(puzzle);
    const { solutions } = solveSuccessfully(board);
    const steps = explainSolvedBoard(board, solutions, 0);
    return { puzzle, board, solution: solutions[0], steps };
  });

test("a hint on a new puzzle points to the pair in the first step", () => {
  for (const { puzzle, board, steps } of explainedPuzzles) {
    const [{ title, placed }] = steps;
    if (title.startsWith("Try: ")) {
      continue;
    }
    const { parts } = findHintSuccessfully(board);
    const pointsToPair = parts.some(
      ({ gridNumber, lineIndexes }) =>
        lineIndexes.length > 0 ||
        (gridNumber !== null && usesGridNumber(placed, gridNumber)),
    );
    assert.ok(pointsToPair, `${title} on ${describePuzzle(puzzle)}`);
  }
});

test("a hint points to something that is still left to find", () => {
  for (const { puzzle, board, solution, steps } of explainedPuzzles) {
    // Placing the pairs one at a time gives a board to try for each step.
    for (const stepIndex of steps.keys()) {
      const pairsSoFar = steps.slice(0, stepIndex).map((step) => step.placed);
      const pairsLeft = steps.slice(stepIndex).map((step) => step.placed);
      const { parts } = findHintSuccessfully(
        addPairsToBoard(board, layOutStage(pairsSoFar, solution)),
      );
      const message = `step ${stepIndex + 1} of ${describePuzzle(puzzle)}`;
      const isAboutDepth = /deeper than 5 steps/.test(parts[0].question);
      const pointsSomewhere = parts.some(
        ({ gridNumber, lineIndexes }) =>
          gridNumber !== null || lineIndexes.length > 0,
      );
      assert.notEqual(pointsSomewhere, isAboutDepth, message);
      for (const { question, gridNumber } of parts) {
        const isLeft =
          gridNumber === null ||
          pairsLeft.some((pair) => usesGridNumber(pair, gridNumber));
        assert.ok(isAboutDepth || !/\d/.test(question), message);
        assert.ok(isLeft, message);
      }
    }
  }
});

test("a hint says when there is more than one solution", () => {
  const { question, gridNumber, lineIndexes } = findOnlyHintPart(
    createBoard(puzzleWithManySolutions),
  );
  assert.equal(
    question,
    "This puzzle has more than one solution from here, so more than one " +
      "pair could work. Try some options, and undo if needed.",
  );
  assert.deepEqual(
    { gridNumber, lineIndexes },
    { gridNumber: null, lineIndexes: [] },
  );
});

test("a hint says when the logic goes too deep, and highlights nothing", () => {
  const n = null;
  const board = createBoard({
    grid: [11, 13, 12, 8, 24, 30, 144, 14, 80, 16, 18, 9, 56, 15, 40, 10],
    line: [n, n, n, 4, n, 6, n, n, n, n, n, n, n, n, n, n],
  });
  assert.deepEqual(findOnlyHintPart(board), {
    question:
      "The logic from here goes deeper than 5 steps, so it's best to try " +
      "some options, and undo if needed.",
    gridNumber: null,
    lineIndexes: [],
  });
});

test("a hint has a part for each stage of a chain of logic", () => {
  const n = null;
  const board = createBoard({
    grid: [26, 22, 15, 22, 121, 120, 144, 48, 14, 24, 22, 13, 14, 13, 40, 14],
    line: [n, 2, n, n, n, 8, n, 10, 11, n, 11, n, 12, n, n, n],
  });
  assert.deepEqual(findHintSuccessfully(board), {
    introduction: "The next step needs a few stages of logic at once.",
    parts: [
      {
        question:
          "What could this grid number pair with? If you tried each pair in " +
          "turn, what would it do to the options of other grid numbers?",
        gridNumber: 121,
        lineIndexes: [],
      },
      {
        question: "Then what pairs could use this bottom strip number?",
        gridNumber: null,
        lineIndexes: [7],
      },
      {
        question: "Then check how many items this grid number can pair with.",
        gridNumber: 22,
        lineIndexes: [],
      },
    ],
  });
});

test("a hint only asks about the same place once in a row", () => {
  const n = null;
  const board = createBoard({
    grid: [40, 144, 13, 100, 25, 180, 144, 20, 14, 13, 26, 25, 24, 30, 29, 36],
    line: [n, n, n, n, 5, n, 8, 9, 9, n, n, n, n, n, n, n],
  });
  const { parts } = findHintSuccessfully(board);
  assert.deepEqual(
    parts.map(({ gridNumber, lineIndexes }) => gridNumber ?? lineIndexes),
    [180, [7], 26],
  );
});

test("a hint still asks about a place that every stage has in common", () => {
  const n = null;
  const board = createBoard({
    grid: [21, 35, 300, 324, 15, 14, 54, 45, 288, 288, 23, 108, 36, 60, 44, 24],
    line: [n, n, n, n, 9, 9, 9, n, 12, n, n, n, n, n, n, n],
  });
  const { solutions } = solveSuccessfully(board);
  const stages = explainSolvedBoard(board, solutions, 0);
  const pairsSoFar = stages.slice(0, 2).map(({ placed }) => placed);
  const { introduction, parts } = findHintSuccessfully(
    addPairsToBoard(board, layOutStage(pairsSoFar, solutions[0])),
  );
  assert.equal(
    introduction,
    "The next step needs a couple of stages of logic at once.",
  );
  assert.deepEqual(
    parts.map(({ gridNumber, lineIndexes }) => gridNumber ?? lineIndexes),
    [54, [4]],
  );
});

test("a hint says when a chain has more than a couple of stages", () => {
  const n = null;
  const puzzle = {
    grid: [23, 25, 24, 48, 120, 96, 23, 144, 24, 135, 26, 44, 20, 26, 84, 22],
    line: [n, n, n, n, n, 8, 8, n, n, n, 15, n, n, 22, n, n],
  };
  const { introduction, parts } = findHintSuccessfully(createBoard(puzzle));
  assert.equal(
    introduction,
    "The next step needs a few stages of logic at once.",
  );
  const [firstPart, ...laterParts] = parts;
  assert.match(firstPart.question, /^What /);
  assert.ok(laterParts.every(({ question }) => question.startsWith("Then ")));
  const places = parts.map(({ gridNumber }) => gridNumber);
  assert.deepEqual(places, [48, null, 26, 26, 24]);
});

test("a hint points to a line number that another pair would waste", () => {
  const n = null;
  const puzzle = {
    grid: [15, 8, 16, 14, 120, 24, 55, 25, 10, 9, 154, 8, 16, 22, 54, 15],
    line: [n, n, n, n, n, n, n, 8, n, 9, n, n, 11, 12, n, n],
  };
  const board = createBoard(puzzle, {
    4: { firstOperand: 10, operation: "×", secondOperand: 12 },
    10: { firstOperand: 11, operation: "×", secondOperand: 14 },
  });
  const { question, gridNumber, lineIndexes } = findOnlyHintPart(board);
  assert.equal(question, "Which grid number pairs could use this?");
  assert.equal(gridNumber, null);
  assert.equal(lineIndexes.length, 1);
});

test("a hint about a repeated grid number asks about counting", () => {
  const { grid, line } = findExplanationPuzzle("Repeated grid number");
  const { question, gridNumber } = findOnlyHintPart(
    createBoard({ grid, line }),
  );
  assert.equal(
    question,
    "Check how many items this grid number can pair with.",
  );
  assert.equal(gridNumber, 70);
});

test("a hint about a repeated line number points to only one of them", () => {
  const n = null;
  const board = createBoard({
    grid: [60, 24, 6, 132, 11, 28, 13, 5, 11, 23, 14, 16, 40, 11, 28, 30],
    line: [n, n, n, 4, 4, n, n, n, n, 7, n, 10, n, n, n, n],
  });
  assert.deepEqual(findOnlyHintPart(board).lineIndexes, [3]);
});

test("a grid number with only one possible partner comes first", () => {
  // The 19 has two possible partners, and the line only has room for one of them. The 80 has only ever had one.
  const n = null;
  const board = createBoard({
    grid: [39, 19, 25, 34, 90, 80, 154, 273, 21, 90, 16, 31, 408, 168, 46, 24],
    line: [n, 4, 6, n, n, n, n, 12, n, n, n, n, n, n, n, n],
  });
  const titles = explainFirstSolution(board).map(({ title }) => title);
  const positionOf80 = titles.indexOf("80 pairs with 24 (4 and 20)");
  const positionOf19 = titles.indexOf("90 pairs with 19 (9 and 10)");
  assert.ok(positionOf80 !== -1 && positionOf80 < positionOf19);
});

test("a hint says when there is nothing left to find", () => {
  const board = createBoard(examplePuzzle);
  const solvedBoard = addPairsToBoard(
    board,
    solveSuccessfully(board).solutions[0],
  );
  assert.deepEqual(findHint(solvedBoard), {
    problem: "You have found every pair.",
  });
});

test("checking marks only the small cells that are wrong", () => {
  // The solution has 14 + 24 below the 38.
  const wrongCellsByEntries: [Partial<CellEntries>, string[]][] = [
    [{}, []],
    [{ firstOperand: 14 }, []],
    [{ firstOperand: 24, operation: "+", secondOperand: 14 }, []],
    [{ firstOperand: 14, secondOperand: 20 }, ["0 secondOperand"]],
    [{ firstOperand: 20, secondOperand: 14 }, ["0 firstOperand"]],
    [{ firstOperand: 14, secondOperand: 14 }, ["0 secondOperand"]],
    [{ firstOperand: 24, operation: "×" }, ["0 operation"]],
    [
      { firstOperand: 18, operation: "+", secondOperand: 20 },
      ["0 firstOperand", "0 secondOperand"],
    ],
  ];
  for (const [entries, wrongCells] of wrongCellsByEntries) {
    const board = createBoard(examplePuzzle, { 0: entries });
    assert.deepEqual(listWrongCells(board), wrongCells);
    assert.deepEqual(checkSuccessfully(board).lineIndexes, []);
  }
});

test("checking marks line numbers that are wrong or in the wrong place", () => {
  const board = createBoard(examplePuzzle);
  const wrongPlacesByLine: [Board["line"], number[]][] = [
    [exampleSolutionLine, []],
    // The 14 belongs one place later, and the puzzle's own 6 has been changed.
    [examplePuzzle.line.with(4, 14), [4]],
    [examplePuzzle.line.with(1, 7), [1]],
    [examplePuzzle.line.with(1, null), []],
  ];
  for (const [line, wrongPlaces] of wrongPlacesByLine) {
    const { lineIndexes } = checkSuccessfully({ ...board, line });
    assert.deepEqual(lineIndexes, wrongPlaces);
  }
  const boardWithLeftover = {
    ...board,
    line: board.line.with(8, 21),
    deducedLineIndexes: [8],
  };
  assert.deepEqual(checkSuccessfully(boardWithLeftover).lineIndexes, [8]);
});

test("checking allows repeated grid numbers to be either way round", () => {
  const board = createBoard(puzzleWithTwo60s);
  const [solution] = solveSuccessfully(board).solutions;
  const solvedBoard = addPairsToBoard(board, solution);
  const [first60, second60] = [1, 6];
  const cells = [...solvedBoard.cells];
  cells[first60] = solvedBoard.cells[second60];
  cells[second60] = solvedBoard.cells[first60];
  assert.notDeepEqual(cells[first60], cells[second60]);
  assert.equal(countClashes(checkSuccessfully({ ...board, cells })), 0);

  cells[first60] = { ...cells[first60], firstOperand: 59 };
  assert.deepEqual(listWrongCells({ ...board, cells }), ["1 firstOperand"]);
});

test("checking compares the board with the closest solution", () => {
  const board = createBoard(puzzleWithManySolutions);
  for (const solution of solveSuccessfully(board).solutions) {
    const solvedBoard = addPairsToBoard(board, solution);
    assert.equal(countClashes(checkSuccessfully(solvedBoard)), 0);

    const cells = solvedBoard.cells.map((cell, index) =>
      index === 0 ? { ...cell, firstOperand: 99 } : cell,
    );
    assert.deepEqual(listWrongCells({ ...solvedBoard, cells }), [
      "0 firstOperand",
    ]);
  }
});

test("checking finds nothing wrong only if the board can be solved", () => {
  const random = createSeededRandom(1);
  let correctCount = 0;
  let wrongCount = 0;
  for (const puzzle of puzzleCollection) {
    const board = createBoardFromPuzzle(puzzle);
    if ("problem" in solveBoard(board)) {
      continue;
    }
    const solutions = solveSuccessfully(board).solutions;
    const { cells } = addPairsToBoard(board, solutions.at(-1)!);
    const otherCells = addPairsToBoard(board, solutions[0]).cells;
    const mixedCells = board.cells.map((cell, index) => {
      const choice = random();
      if (choice < 0.7) {
        return cell;
      }
      if (choice < 0.95) {
        return choice < 0.85 ? cells[index] : otherCells[index];
      }
      return { ...cells[index], secondOperand: 7 };
    });
    const mixedBoard = { ...board, cells: mixedCells };
    const isCorrect = countClashes(checkSuccessfully(mixedBoard)) === 0;
    assert.equal(
      isCorrect,
      findAllSolutions(puzzle).some(
        (solution) => layOutSolution(solution, mixedBoard) !== null,
      ),
      describePuzzle(puzzle),
    );
    correctCount += isCorrect ? 1 : 0;
    wrongCount += isCorrect ? 0 : 1;
  }
  assert.ok(correctCount > 0 && wrongCount > 0);
});

test("checking fills in the rest once every small number is right", () => {
  const puzzles = [
    examplePuzzle,
    puzzleWithTwo60s,
    puzzleWithManySolutions,
    puzzleOfFours,
  ];
  for (const puzzle of puzzles) {
    const board = fillInSmallNumbers(createBoard(puzzle));
    const finishedBoard = finishByChecking(board);
    assert.ok(finishedBoard !== null);
    assertSolved(board, finishedBoard);

    // There is nothing left to fill in, so checking again changes nothing.
    assert.ok(haveSameEntries(finishByChecking(finishedBoard)!, finishedBoard));
  }
});

test("checking keeps small numbers the way round the player has them", () => {
  const board = fillInSmallNumbers(createBoard(examplePuzzle));
  const cells = board.cells.map((cell) => ({
    ...cell,
    firstOperand: cell.secondOperand,
    secondOperand: cell.firstOperand,
  }));
  const swappedBoard = { ...board, cells };
  const finishedBoard = finishByChecking(swappedBoard);
  assert.ok(finishedBoard !== null);
  assertSolved(swappedBoard, finishedBoard);
});

test("checking fills in nothing if a small number is missing or wrong", () => {
  const board = fillInSmallNumbers(createBoard(examplePuzzle));
  const changes: Partial<BoardCell>[] = [
    { firstOperand: null },
    { firstOperand: 99 },
    { operation: "×" },
  ];
  // The first grid number is 38, which is a sum.
  for (const change of changes) {
    const [firstCell, ...otherCells] = board.cells;
    const changedCell = { ...firstCell, ...change };
    const cells = [changedCell, ...otherCells];
    assert.equal(finishByChecking({ ...board, cells }), null);
  }
  const line = board.line.with(4, 14);
  assert.equal(finishByChecking({ ...board, line }), null);
});

test("checking says when the puzzle itself has no solution", () => {
  const changedGrid = createBoard(examplePuzzle, { 0: { gridNumber: 39 } });
  const puzzleBeingEntered: Board = {
    ...createBoard(puzzleWithNoSolution),
    givenLine: null,
  };
  for (const board of [changedGrid, puzzleBeingEntered]) {
    const result = checkBoard(board);
    assert.ok("problem" in result);
    assert.match(result.problem, /This puzzle has no solution/);
  }
  const viablePuzzle = { ...createBoard(examplePuzzle), givenLine: null };
  assert.equal(countClashes(checkSuccessfully(viablePuzzle)), 0);
});

test("solving a cell finds the number for each place on the board", () => {
  const board = createBoard(examplePuzzle);
  exampleSolutionLine.forEach((number, lineIndex) => {
    assert.equal(findCorrectNumber(board, { lineIndex }), number);
  });
  for (const cellIndex of board.cells.keys()) {
    const first = findCorrectNumber(board, {
      cellIndex,
      field: "firstOperand",
    });
    const second = findCorrectNumber(board, {
      cellIndex,
      field: "secondOperand",
    });
    assert.ok(typeof first === "number" && typeof second === "number");
    const results = [first + second, first * second];
    assert.ok(results.includes(examplePuzzle.grid[cellIndex]));
  }
});

test("solving a cell corrects it, whatever else is wrong", () => {
  const solvedBoard = addPairsToBoard(
    createBoard(examplePuzzle),
    solveSuccessfully(createBoard(examplePuzzle)).solutions[0],
  );
  const { firstOperand, secondOperand } = solvedBoard.cells[0];
  const cells = solvedBoard.cells.with(0, {
    ...solvedBoard.cells[0],
    // The other way round, with one number wrong and the wrong sign.
    firstOperand: secondOperand,
    operation: "×",
    secondOperand: 99,
  });
  // The puzzle's own 6 has been changed, and so has another line number.
  const line = solvedBoard.line.with(1, 7).with(4, 9);
  const board = { ...solvedBoard, cells, line };
  assert.equal(
    findCorrectNumber(board, { cellIndex: 0, field: "firstOperand" }),
    secondOperand,
  );
  assert.equal(
    findCorrectNumber(board, { cellIndex: 0, field: "secondOperand" }),
    firstOperand,
  );
  assert.equal(findCorrectNumber(board, { lineIndex: 1 }), 6);
  assert.equal(findCorrectNumber(board, { lineIndex: 4 }), 10);
});

test("solving every cell in turn finishes any puzzle", () => {
  const puzzles = [
    examplePuzzle,
    puzzleWithTwo60s,
    puzzleWithManySolutions,
    puzzleOfFours,
  ];
  for (const puzzle of puzzles) {
    let board = createBoard(puzzle);
    for (const cellIndex of board.cells.keys()) {
      for (const field of ["secondOperand", "firstOperand"] as const) {
        const number = findCorrectNumber(board, { cellIndex, field });
        const cell = { ...board.cells[cellIndex], [field]: number };
        board = { ...board, cells: board.cells.with(cellIndex, cell) };
      }
    }
    assert.ok(finishByChecking(board) !== null);
  }
});

test("solving a cell says when the puzzle itself has no solution", () => {
  const board = createBoard(examplePuzzle, { 0: { gridNumber: 39 } });
  const result = findCorrectNumber(board, { lineIndex: 0 });
  assert.ok(typeof result !== "number");
  assert.match(result.problem, /This puzzle has no solution/);
});
