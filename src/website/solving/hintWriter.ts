import { createStateWithKnownPairs } from "../../logic/deductiveSolver.ts";
import { haveSameRange } from "../../logic/lineNeeds.ts";
import type { LineNeed } from "../../logic/lineNeeds.ts";
import {
  countSolvableCopies,
  countUnsolvedCopies,
  findOptionsForGridNumber,
  updateLine,
} from "../../logic/solverState.ts";
import type { SolverState } from "../../logic/solverState.ts";
import {
  findNextStage,
  MOST_STAGES_AT_ONCE,
} from "../../logic/solvingStage.ts";
import type { Elimination, SolvingStage } from "../../logic/solvingStage.ts";
import type { Contradiction } from "../../logic/techniques/chain.ts";
import { findPairsForSubject } from "../../logic/techniques/technique.ts";
import type { Subject } from "../../logic/techniques/technique.ts";
import { generateSolutions } from "../../puzzle/bruteForceSolver.ts";
import {
  findLineSlots,
  haveSameNumbers,
  includesPair,
  countPairs,
} from "../../puzzle/puzzle.ts";
import type { NumberPair, Puzzle } from "../../puzzle/puzzle.ts";
import { findEnteredLine, findGivenLine, isComplete } from "../board/board.ts";
import type { Board, Operation } from "../board/board.ts";
import { listPairChoices } from "../board/pairChoices.ts";
import { createPuzzle, removeMistakes } from "./boardSolver.ts";
import type { Problem } from "./boardSolver.ts";
import { countClashes, layOutSolution } from "./solutionLayout.ts";
import type { Clashes, PairLayout } from "./solutionLayout.ts";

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

/** What the player has wrong, which takes the place of a hint until it is put right. */
export type Mistakes = {
  clashes: Clashes;
  message: string;
};

/** Points out any mistakes, or else points towards the next pair to find, from where the player has got to. */
export function findHint(board: Board): Hint | Mistakes | Problem {
  const result = removeMistakes(board);
  if ("problem" in result) {
    return result;
  }
  const { clashes } = result;
  const mistakeCount = countClashes(clashes);
  if (mistakeCount > 0) {
    const message =
      mistakeCount === 1
        ? "This cell is not filled in correctly."
        : "These cells are not filled in correctly.";
    return { clashes, message };
  }
  const puzzle = createPuzzle(board, findEnteredLine(board));
  if ("problem" in puzzle) {
    return puzzle;
  }
  const state = findCurrentState(puzzle, board);
  if (state.placed.length === countPairs(puzzle)) {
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

/** Works out where the player has got to. The board must have no mistakes, so its pairs can all be used together. */
function findCurrentState(puzzle: Puzzle, board: Board): SolverState {
  // This counts the same possible pairs as the table lists.
  const givenPuzzle = { ...puzzle, line: findGivenLine(board) };
  const state = createStateWithKnownPairs(
    givenPuzzle,
    listKnownPairs(board),
    findEnteredLine(board),
  )!;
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
function listKnownPairs(board: Board): NumberPair[] {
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
