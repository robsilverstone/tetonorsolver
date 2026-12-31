import { findAllSolutions, generateSolutions } from "../bruteForceSolver.ts";
import { createStateWithKnownPairs } from "../deductiveSolver.ts";
import { haveSameRange } from "../lineNeeds.ts";
import type { LineNeed } from "../lineNeeds.ts";
import {
  assertValidPuzzle,
  findLineSlots,
  haveSameNumbers,
  includesPair,
  PAIR_COUNT,
} from "../puzzle.ts";
import type { LineEntry, NumberPair, Puzzle, Solution } from "../puzzle.ts";
import {
  countSolvableCopies,
  countUnsolvedCopies,
  createInitialState,
  findOptionsForGridNumber,
  updateLine,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { findNextStage, MOST_STAGES_AT_ONCE } from "../solvingStage.ts";
import type { Elimination, SolvingStage } from "../solvingStage.ts";
import type { Contradiction } from "../techniques/chain.ts";
import { findPairsForSubject } from "../techniques/technique.ts";
import type { Subject } from "../techniques/technique.ts";
import {
  calculate,
  findEnteredLine,
  findGivenLine,
  incompleteGridProblem,
  isComplete,
} from "./board.ts";
import type { Board, NumberPlace, Operation } from "./board.ts";
import { listPairChoices } from "./pairChoices.ts";
import {
  addPairsToBoard,
  countClashes,
  findClashes,
  layOutSolution,
} from "./solutionLayout.ts";
import type { Clashes, PairLayout } from "./solutionLayout.ts";
import { explainSolution } from "./solutionPath.ts";
import type { SolutionStage } from "./solutionPath.ts";

/** Something the player needs to know or put right first. */
export type Problem = { problem: string };

/** A stored puzzle always has a solution, so if none is left then the player has made a mistake since. */
const mistakeProblem: Problem = {
  problem: "Something you have filled in does not lead to a solution.",
};

const noSolutionProblem: Problem = {
  problem:
    "This puzzle has no solution. Check the numbers in the grid " +
    "and the bottom strip.",
};

const severalSolutionsAdvice =
  "This puzzle has more than one solution from here, so more than one " +
  "pair could work. Try some options, and undo if needed.";

const deepLogicAdvice =
  `The logic from here goes deeper than ${MOST_STAGES_AT_ONCE} steps, so ` +
  "it's best to try some options, and undo if needed.";

const tryEachPairQuestion =
  "If you tried each pair in turn, what would it do to the options of " +
  "other grid numbers?";

/** Points towards each family of techniques without giving the answer away. */
const questionsByFamily: Record<string, string> = {
  "Eight sums and eight products":
    "How many of the grid numbers can only be sums, or only products?",
  "Closed group": "Do any grid numbers share the same few partners?",
  "Counting blanks":
    "How much space in the bottom strip will the other grid numbers need?",
  "Odd group": "Could any pair leave another number with no partner?",
  Loop:
    "Some grid numbers have only two possible partners each, and lead from " +
    "one to another in a loop. A loop like that can only be solved in two " +
    "ways. Can you find it, and would both ways fit in the bottom strip?",
  "Two grid numbers together":
    "Do any two other grid numbers have only a few ways to pair up?",
  Colouring: "Are there other numbers with only two possible partners?",
  "No room across several gaps":
    "Would every pair still have room in the bottom strip?",
};

export type SolvedBoard = {
  solutions: PairLayout[][];
};

export type CheckedBoard = {
  clashes: Clashes;
  /** The whole board filled in, or null until the player has found every small number. */
  finishedBoard: Board | null;
};

/** The part of the puzzle that a hint highlights. */
type HintPlace = {
  gridNumber: number | null;
  lineIndexes: number[];
};

/** For a hint about a technique, or about having to guess, because neither is about one part of the puzzle. */
const noPlace: HintPlace = { gridNumber: null, lineIndexes: [] };

/** One thing to think about, and where to look. This never includes the answer. */
export type HintPart = HintPlace & { question: string };

/** How to find the next pair. There is more than one part if finding it takes a chain of logic. */
export type Hint = {
  introduction: string | null;
  parts: HintPart[];
};

/** Checks a puzzle before it is stored. Returns null if there is nothing wrong with it. */
export function findProblemWithPuzzle(board: Board): Problem | null {
  const puzzle = createPuzzleFromBoard(board);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const isSolvable = !generateSolutions(puzzle).next().done;
  return isSolvable ? null : noSolutionProblem;
}

/** Finds what clashes with the solution that is closest to what the player has filled in. */
export function checkBoard(board: Board): CheckedBoard | Problem {
  // Until the puzzle is stored, the whole line is part of the puzzle.
  const isStored = board.givenLine !== null;
  const puzzle = createPuzzle(
    board,
    isStored ? findGivenLine(board) : board.line,
  );
  if ("problem" in puzzle) {
    return puzzle;
  }
  const closest = findClosestSolution(puzzle, board);
  if (closest === null) {
    return noSolutionProblem;
  }
  const { solution, clashes } = closest;
  const isAllCorrect = countClashes(clashes) === 0;
  return {
    clashes,
    finishedBoard: isAllCorrect ? finishBoard(board, solution) : null,
  };
}

/** Finds the number that belongs in one place, going by the solution that is closest to what the player has filled in. */
export function findCorrectNumber(
  board: Board,
  place: NumberPlace,
): number | Problem {
  // The player may have changed the puzzle's own line numbers, so this goes back to the ones that were stored.
  const puzzle = createPuzzle(board, board.givenLine ?? board.line);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const closest = findClosestSolution(puzzle, board);
  if (closest === null) {
    return noSolutionProblem;
  }
  const { solution, clashes } = closest;
  if ("lineIndex" in place) {
    return solution.line[place.lineIndex];
  }
  const boardWithoutClashes = removeClashingFields(board, clashes);
  const layout = layOutSolution(solution, boardWithoutClashes)!;
  const { cells } = addPairsToBoard(boardWithoutClashes, layout);
  return cells[place.cellIndex][place.field]!;
}

function removeClashingFields(board: Board, { fieldsByCell }: Clashes): Board {
  const cells = board.cells.map((cell, cellIndex) => {
    const blankFields = fieldsByCell[cellIndex].map((field) => [field, null]);
    return { ...cell, ...Object.fromEntries(blankFields) };
  });
  return { ...board, cells };
}

/** Finds the solution that clashes least with the board, or null if the puzzle has no solution. */
function findClosestSolution(
  puzzle: Puzzle,
  board: Board,
): { solution: Solution; clashes: Clashes } | null {
  let closest: { solution: Solution; clashes: Clashes } | null = null;
  for (const solution of generateSolutions(puzzle)) {
    const clashes = findClashes(solution, board);
    if (
      closest === null ||
      countClashes(clashes) < countClashes(closest.clashes)
    ) {
      closest = { solution, clashes };
    }
    if (countClashes(clashes) === 0) {
      break;
    }
  }
  return closest;
}

/** Fills in any signs and line numbers that are missing, but only if every small number is there. */
function finishBoard(board: Board, solution: Solution): Board | null {
  const hasEverySmallNumber = board.cells.every(
    ({ firstOperand, secondOperand }) =>
      firstOperand !== null && secondOperand !== null,
  );
  const layout = hasEverySmallNumber ? layOutSolution(solution, board) : null;
  return layout === null ? null : addPairsToBoard(board, layout);
}

/** Finds every solution that agrees with what the player has filled in. */
export function solveBoard(board: Board): SolvedBoard | Problem {
  const puzzle = createPuzzleFromBoard(board);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const solutions = findAllSolutions(puzzle)
    .map((solution) => layOutSolution(solution, board))
    .filter((layout) => layout !== null);
  return solutions.length === 0 ? mistakeProblem : { solutions };
}

/** Lists every stage that leads from the stored puzzle to one of its solutions, whatever the player has found. */
export function explainSolvedBoard(
  board: Board,
  solutions: PairLayout[][],
  solutionIndex: number,
): SolutionStage[] {
  const puzzle = createPuzzleFromBoard(board, findGivenLine(board));
  if ("problem" in puzzle) {
    return [];
  }
  // The player's entries can leave fewer solutions than the puzzle has.
  const allSolutions = findAllSolutions(puzzle).map(
    ({ placements }) => placements,
  );
  return explainSolution(
    createInitialState(puzzle),
    solutions[solutionIndex],
    allSolutions,
    board.showcasedTechnique,
  );
}

/** Points towards the next pair to find, from where the player has got to. */
export function findHint(board: Board): Hint | Problem {
  const puzzle = createPuzzleFromBoard(board);
  if ("problem" in puzzle) {
    return puzzle;
  }
  const state = findCurrentState(puzzle, board);
  if (state === null || !hasSolutionThatFits(puzzle, board)) {
    return mistakeProblem;
  }
  if (state.placed.length === PAIR_COUNT) {
    return { problem: "You have found every pair." };
  }
  const stage = findNextStage(state, board.showcasedTechnique);
  if (stage === null) {
    const question = hasSeveralSolutionsThatFit(puzzle, board)
      ? severalSolutionsAdvice
      : deepLogicAdvice;
    return {
      introduction: null,
      parts: [{ ...noPlace, question }],
    };
  }
  return createHint(state, stage, board);
}

function createHint(
  state: SolverState,
  { eliminations, placing }: SolvingStage,
  board: Board,
): Hint {
  const subject = placing.subject!;
  const placePart = createHintPart(state, subject, board);
  if (eliminations.length === 0) {
    return { introduction: null, parts: [placePart] };
  }
  const contradictions = eliminations
    .map(({ deduction }) => deduction.contradiction)
    .filter((contradiction) => contradiction !== undefined);
  if (contradictions.length === 0) {
    return createTechniqueHint(placePart, eliminations);
  }
  const areAllAboutSubject =
    contradictions.length === eliminations.length &&
    contradictions.every(({ supposedPair }) =>
      isAboutSubject(supposedPair, subject),
    );
  return areAllAboutSubject
    ? createRivalHint(state, subject, contradictions, board)
    : createMixedHint(placePart, subject, eliminations, board);
}

function isAboutSubject(pair: NumberPair, subject: Subject): boolean {
  return findPairsForSubject([pair], subject).length > 0;
}

/** Asks about supposing each of the other pairs for the same place in the puzzle. */
function createRivalHint(
  state: SolverState,
  subject: Subject,
  rivals: Contradiction[],
  board: Board,
): Hint {
  const unmetNeed = findSharedLineProblem(rivals);
  if (unmetNeed !== null) {
    const part = createHintPart(state, unmetNeed, board);
    const question =
      unmetNeed.blankCount === 0
        ? "Which grid number pairs could use this?"
        : part.question;
    return { introduction: null, parts: [{ ...part, question }] };
  }

  const trial = createTrialPart(subject, board);
  const longestConsequences = findLongest(
    rivals.map((rival) => listConsequences(rival, board)),
  );
  // Trying each pair is all there is to do if they all go wrong straight away.
  if (longestConsequences.length === 1) {
    return { introduction: null, parts: [trial] };
  }
  const consequences = mergeRepeats(longestConsequences);
  return {
    introduction: introduceStages(consequences.length + 1),
    parts: [trial, ...consequences.map(startWithThen)],
  };
}

/** Asks about each thing that has to be ruled out in turn, and then about the next pair itself. */
function createMixedHint(
  placePart: HintPart,
  subject: Subject,
  eliminations: Elimination[],
  board: Board,
): Hint {
  const eliminationParts = eliminations.flatMap(({ technique, deduction }) => {
    if (deduction.contradiction === undefined) {
      return [{ ...noPlace, question: questionsByFamily[technique.family] }];
    }
    const { smaller, larger } = deduction.contradiction.supposedPair;
    const trialSubject = isAboutSubject({ smaller, larger }, subject)
      ? subject
      : { gridNumber: smaller + larger };
    const consequences = listConsequences(deduction.contradiction, board);
    return [
      createTrialPart(trialSubject, board),
      ...(consequences.length === 1 ? [] : consequences),
    ];
  });
  const [firstPart, ...otherParts] = mergeRepeats([
    ...eliminationParts,
    placePart,
  ]);
  return {
    introduction: introduceStages(otherParts.length + 1),
    parts: [firstPart, ...otherParts.map(startWithThen)],
  };
}

/** Asks about the next pair's place in the puzzle, and then about each technique that leads to it. */
function createTechniqueHint(
  placePart: HintPart,
  eliminations: Elimination[],
): Hint {
  const everyQuestion = eliminations.map(
    ({ technique }) => questionsByFamily[technique.family],
  );
  const [firstQuestion, ...otherQuestions] = everyQuestion.filter(
    (question, index) => question !== everyQuestion[index - 1],
  );
  const firstPart = {
    ...placePart,
    question: `${placePart.question} ${firstQuestion}`,
  };
  if (otherQuestions.length === 0) {
    return { introduction: null, parts: [firstPart] };
  }
  const otherParts = otherQuestions.map((question) =>
    startWithThen({ ...noPlace, question }),
  );
  return {
    introduction: introduceStages(otherParts.length + 1),
    parts: [firstPart, ...otherParts],
  };
}

function introduceStages(stageCount: number): string {
  const description = stageCount === 2 ? "a couple of" : "a few";
  return `The next step needs ${description} stages of logic at once.`;
}

/** Finds the part of the line that every rival would leave unusable straight away, or null if there is none. */
function findSharedLineProblem(rivals: Contradiction[]): LineNeed | null {
  const [firstNeed, ...otherNeeds] = rivals.map(({ links, ending }) => {
    const isImmediate = links.length === 0 && "subject" in ending;
    return isImmediate && !("gridNumber" in ending.subject)
      ? ending.subject
      : null;
  });
  const isShared = otherNeeds.every(
    (need) =>
      firstNeed !== null &&
      need !== null &&
      haveSameRange(need, firstNeed) &&
      need.blankCount === firstNeed.blankCount,
  );
  return isShared ? firstNeed : null;
}

/** Lists each thing to work out after supposing a pair, up to what goes wrong. */
function listConsequences(
  { links, finalState, ending }: Contradiction,
  board: Board,
): HintPart[] {
  const linkParts = links.map(({ state, deduction, technique }) =>
    technique === null
      ? createHintPart(state, deduction.subject!, board)
      : { ...noPlace, question: questionsByFamily[technique.family] },
  );
  if ("subject" in ending) {
    return [...linkParts, createHintPart(finalState, ending.subject, board)];
  }
  const { gridNumber, cases } = ending;
  const longestCase = findLongest(
    cases.map((possibility) => listConsequences(possibility, board)),
  );
  return [...linkParts, createTrialPart({ gridNumber }, board), ...longestCase];
}

/** Several stages in a row can lead to the same hint, for example if they are all about a repeated number. */
function mergeRepeats(parts: HintPart[]): HintPart[] {
  return parts.filter(
    (part, index) => index === 0 || !isSameHint(part, parts[index - 1]),
  );
}

function isSameHint(first: HintPart, second: HintPart): boolean {
  return (
    first.question === second.question &&
    first.gridNumber === second.gridNumber &&
    first.lineIndexes.join() === second.lineIndexes.join()
  );
}

function findLongest(lists: HintPart[][]): HintPart[] {
  return lists.reduce((longest, list) =>
    list.length > longest.length ? list : longest,
  );
}

function startWithThen({ question, ...place }: HintPart): HintPart {
  const firstLetter = question.charAt(0).toLowerCase();
  return { ...place, question: `Then ${firstLetter}${question.slice(1)}` };
}

function createHintPart(
  state: SolverState,
  subject: Subject,
  board: Board,
): HintPart {
  const place = locateSubject(subject, board);
  const needsEveryPartner =
    "gridNumber" in subject && hasSeveralToPair(state, subject.gridNumber);
  const question = needsEveryPartner
    ? "Check how many items this grid number can pair with."
    : askAboutPlace(place, board);
  return { ...place, question };
}

/** Asks what would happen with each of the subject's pairs. */
function createTrialPart(subject: Subject, board: Board): HintPart {
  const place = locateSubject(subject, board);
  const question = `${askAboutPlace(place, board)} ${tryEachPairQuestion}`;
  return { ...place, question };
}

/** Checks whether a repeated grid number needs more than one partner, which there may or may not be enough of. */
function hasSeveralToPair(state: SolverState, gridNumber: number): boolean {
  const options = findOptionsForGridNumber(state, gridNumber);
  const isShortOfPartners =
    countSolvableCopies(state, options) <
    countUnsolvedCopies(state, gridNumber);
  return options.length > 1 || (options.length === 1 && isShortOfPartners);
}

function askAboutPlace(
  { gridNumber, lineIndexes }: HintPlace,
  board: Board,
): string {
  if (gridNumber !== null) {
    return "What could this grid number pair with?";
  }
  const isEmpty = lineIndexes.every(
    (lineIndex) => board.line[lineIndex] === null,
  );
  return isEmpty
    ? "Which pairs have a number that could go here in the bottom strip?"
    : "What pairs could use this bottom strip number?";
}

/** Works out where the player has got to, or returns null if their pairs cannot all be used together. */
function findCurrentState(puzzle: Puzzle, board: Board): SolverState | null {
  // This counts the same possible pairs as the table lists.
  const givenPuzzle = { ...puzzle, line: findGivenLine(board) };
  const state = createStateWithKnownPairs(
    givenPuzzle,
    listKnownPairs(board),
    findEnteredLine(board),
  );
  if (state === null) {
    return null;
  }
  return updateLine(leaveOutDisabledPairs(state, board));
}

/** The player can already see which pairs the table disables, so there is no need to rule them out again. */
function leaveOutDisabledPairs(state: SolverState, board: Board): SolverState {
  const choices = listPairChoices(board).flatMap((row) => row.choices);
  const selectablePairs = choices
    .filter((choice) => choice.state === "unpaired")
    .map(({ pair }) => pair);
  return {
    ...state,
    candidates: state.candidates.filter((candidate) =>
      includesPair(selectablePairs, candidate),
    ),
  };
}

function locateSubject(subject: Subject, board: Board): HintPlace {
  if ("gridNumber" in subject) {
    return { gridNumber: subject.gridNumber, lineIndexes: [] };
  }
  const enteredLine = findEnteredLine(board);
  const slots = findLineSlots(enteredLine);
  const isAboutBlanks = subject.blankCount > 0;
  const matchingIndexes = [...slots.keys()].filter(
    (lineIndex) =>
      haveSameRange(slots[lineIndex], subject) &&
      (enteredLine[lineIndex] === null) === isAboutBlanks,
  );
  // Blanks that already show a worked out number only matter if there are no empty ones.
  const emptyIndexes = matchingIndexes.filter(
    (lineIndex) => board.line[lineIndex] === null,
  );
  // One number is enough to look at, even if the line repeats it.
  return {
    gridNumber: null,
    lineIndexes:
      emptyIndexes.length > 0 ? emptyIndexes : matchingIndexes.slice(0, 1),
  };
}

/** Creates the puzzle, unless one of the player's calculations is wrong. */
function createPuzzleFromBoard(
  board: Board,
  line: LineEntry[] = findEnteredLine(board),
): Puzzle | Problem {
  const completeCells = board.cells.filter(isComplete);
  const wrongCell = completeCells.find(
    ({ gridNumber, firstOperand, operation, secondOperand }) =>
      calculate(firstOperand, operation, secondOperand) !== gridNumber,
  );
  if (wrongCell !== undefined) {
    const { gridNumber, firstOperand, operation, secondOperand } = wrongCell;
    return {
      problem:
        `${firstOperand} ${operation} ${secondOperand} does not make ` +
        `${gridNumber}.`,
    };
  }
  return createPuzzle(board, line);
}

function createPuzzle(board: Board, line: LineEntry[]): Puzzle | Problem {
  const grid = board.cells
    .map((cell) => cell.gridNumber)
    .filter((gridNumber) => gridNumber !== null);
  if (grid.length < board.cells.length) {
    return { problem: incompleteGridProblem };
  }
  const puzzle = { grid, line };
  try {
    assertValidPuzzle(puzzle);
  } catch (error) {
    return { problem: (error as Error).message };
  }
  return puzzle;
}

function hasSolutionThatFits(puzzle: Puzzle, board: Board): boolean {
  return !generateSolutionsThatFit(puzzle, board).next().done;
}

function hasSeveralSolutionsThatFit(puzzle: Puzzle, board: Board): boolean {
  const solutions = generateSolutionsThatFit(puzzle, board);
  solutions.next();
  return !solutions.next().done;
}

/** Finds solutions one at a time, so that nothing more is worked out than is needed. */
function* generateSolutionsThatFit(
  puzzle: Puzzle,
  board: Board,
): Generator<PairLayout[]> {
  for (const solution of generateSolutions(puzzle)) {
    const layout = layOutSolution(solution, board);
    if (layout !== null) {
      yield layout;
    }
  }
}

/** Lists the pairs that the player has written out in full. */
export function listKnownPairs(board: Board): NumberPair[] {
  const sumPairs = listPairsWithOperation(board, "+");
  const productPairs = listPairsWithOperation(board, "×");
  // A pair can be written under both its sum and its product, but it is still only one pair.
  for (const sumPair of sumPairs) {
    const sameIndex = productPairs.findIndex((productPair) =>
      haveSameNumbers(productPair, sumPair),
    );
    if (sameIndex !== -1) {
      productPairs.splice(sameIndex, 1);
    }
  }
  return [...sumPairs, ...productPairs];
}

function listPairsWithOperation(
  board: Board,
  operation: Operation,
): NumberPair[] {
  const cells = board.cells
    .filter(isComplete)
    .filter((cell) => cell.operation === operation);
  return cells.map(({ firstOperand, secondOperand }) => ({
    smaller: Math.min(firstOperand, secondOperand),
    larger: Math.max(firstOperand, secondOperand),
  }));
}
