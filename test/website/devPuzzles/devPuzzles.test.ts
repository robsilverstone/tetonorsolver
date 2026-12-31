import assert from "node:assert/strict";
import { test } from "node:test";
import { createInitialState } from "../../../src/logic/solverState.ts";
import { findNextStage, finishStage } from "../../../src/logic/solvingStage.ts";
import type { SolvingStage } from "../../../src/logic/solvingStage.ts";
import { difficultyTable } from "../../../src/logic/techniques/allTechniques.ts";
import { createBoardFromPuzzle } from "../../../src/website/board/board.ts";
import {
  explainSolvedBoard,
  solveBoard,
} from "../../../src/website/solving/boardSolver.ts";
import {
  explanationPuzzles,
  techniquePuzzles,
} from "../../../src/website/devPuzzles/devPuzzles.ts";
import type {
  DevPuzzle,
  TechniquePuzzle,
} from "../../../src/website/devPuzzles/devPuzzles.ts";
import type { Explanation } from "../../../src/website/solving/solutionPath.ts";

/** What to find in the step that shows each kind of explanation. */
const wordingByKind: Record<string, RegExp> = {
  "Only possible partner": /^The \d+ in the grid has only one possible partner/,
  "Only remaining partner":
    /^The \d+ in the grid has .* is the only remaining option/,
  "Some partners already ruled out":
    /^The \d+ in the grid has .* already been ruled out/,
  "Repeated grid number": /^There are \w+ \d+s from the grid left to pair up/,
  "Repeated grid number with one partner": /^Each \d+ left in the grid/,
  "Bottom strip number": /^There's one \d+ in the bottom strip left to use/,
  "Repeated bottom strip number":
    /^There are \w+ \d+s in the bottom strip left to use/,
  Blank: /^The blank .* needs a number/,
  "Several blanks": /^The \w+ blanks .* need/,
  "No room in the bottom strip":
    /\? (There's no room|The only places? for|There's only one place|The bottom strip only has)/,
  "Nothing left to pair with": /Suppose .* has nothing left to pair with/,
  "Not enough partners": /Suppose .* only enough partners left/,
  "Unused bottom strip number": /Suppose .* no pair left in the grid can use/,
  "Unfilled blank": /Suppose .* no pair left in the grid can fill/,
  "Not enough numbers for the blanks":
    /Suppose .* but the pairs left in the grid (only )?have/,
  "Separate cases": /Suppose .* If it's \d+, then/,
  "Trying each pair":
    /^There's no deductive technique .* leads to a solution\.$/,
  "Choosing between solutions":
    /^There's no deductive technique .* could pair with several numbers/,
};

/** Finds the stage of solving that the puzzle is meant to show. */
function findNamedStage({
  name,
  step,
  isShowcased,
  grid,
  line,
}: TechniquePuzzle): SolvingStage {
  const showcasedTechnique = isShowcased ? name : undefined;
  let state = createInitialState({ grid, line });
  for (let earlierStep = 1; earlierStep < step; earlierStep++) {
    state = finishStage(state, findNextStage(state, showcasedTechnique)!);
  }
  return findNextStage(state, showcasedTechnique)!;
}

function explainStep({ step, grid, line }: DevPuzzle): Explanation {
  const board = createBoardFromPuzzle({ grid, line });
  const result = solveBoard(board);
  assert.ok(!("problem" in result));
  return explainSolvedBoard(board, result.solutions, 0)[step - 1].explanation;
}

function listParagraphs({ text, answers }: Explanation): string[] {
  return [
    text.join(" "),
    ...answers.map(({ question, answer }) => `${question} ${answer.join(" ")}`),
  ];
}

test("no puzzle has a grid number that is too small to be interesting", () => {
  for (const { name, grid } of [...techniquePuzzles, ...explanationPuzzles]) {
    assert.ok(Math.min(...grid) >= 6, name);
  }
});

test("there is a puzzle for each row of the difficulty table, in order", () => {
  assert.deepEqual(
    techniquePuzzles.map(({ name, level }) => ({ name, level })),
    difficultyTable.map(({ name, level }) => ({ name, level })),
  );
});

test("each puzzle uses only its own technique at the step it names", () => {
  for (const puzzle of techniquePuzzles) {
    const { eliminations, placingRating } = findNamedStage(puzzle);
    const names = eliminations.map(({ technique }) => technique.name);
    assert.deepEqual(names.length === 0 ? [placingRating.name] : names, [
      puzzle.name,
    ]);
  }
});

test("a puzzle is only marked as showcased if it has to be", () => {
  for (const puzzle of techniquePuzzles.filter((each) => each.isShowcased)) {
    const { eliminations } = findNamedStage({ ...puzzle, isShowcased: false });
    const names = eliminations.map(({ technique }) => technique.name);
    assert.ok(!names.includes(puzzle.name), puzzle.name);
  }
});

test(
  "there is a puzzle for every kind of explanation, which shows it at " +
    "the step it names",
  () => {
    assert.deepEqual(
      explanationPuzzles.map(({ name }) => name),
      Object.keys(wordingByKind),
    );
    for (const puzzle of explanationPuzzles) {
      const wording = wordingByKind[puzzle.name];
      const paragraphs = listParagraphs(explainStep(puzzle));
      assert.ok(
        paragraphs.some((paragraph) => wording.test(paragraph)),
        puzzle.name,
      );
    }
  },
);
