import { findGridNumberWithFewestOptions } from "../../logic/deductiveSolver.ts";
import { describeBlanks } from "../../logic/lineNeeds.ts";
import {
  findGivenNumbers,
  haveSameNumbers,
  includesPair,
  countPairs,
  listPairNumbers,
  usesGridNumber,
} from "../../puzzle/puzzle.ts";
import type {
  LineEntry,
  NumberPair,
  PairPlacement,
} from "../../puzzle/puzzle.ts";
import {
  countUnsolvedCopies,
  eliminateCandidates,
  pairsFitLine,
  placePairAndUpdateLine,
} from "../../logic/solverState.ts";
import type { SolverState } from "../../logic/solverState.ts";
import {
  findEveryElimination,
  findNextStage,
  ruleOut,
} from "../../logic/solvingStage.ts";
import type { Elimination } from "../../logic/solvingStage.ts";
import { explainContradiction } from "../../logic/techniques/chain.ts";
import { lineFit, restRuledOut } from "../../logic/techniques/placing.ts";
import {
  capitalise,
  describeCopy,
  describeLackOfRoom,
  describePair,
  describePartner,
  describeRepeat,
  findOtherPotentialPairs,
  findPairsForSubject,
  findPartnerNumber,
  findPotentialPairs,
  groupByReason,
  joinWords,
} from "../../logic/techniques/technique.ts";
import type { Subject } from "../../logic/techniques/technique.ts";
import type { Operation } from "../board/board.ts";
import { fillCertainBlanks } from "../board/lineDeduction.ts";
import { findPartnerOperation } from "../board/pairChoices.ts";
import type { ChoiceState } from "../board/pairChoices.ts";

/** One pair of the solution, and how to find it. */
export type SolutionStage = {
  title: string;
  explanation: Explanation;
  placed: PairPlacement;
  ruledOut: NumberPair[];
  /** Everything in place, and everything ruled out, once this stage is done. */
  placedSoFar: PairPlacement[];
  ruledOutSoFar: NumberPair[];
  /** The line once this stage is done, with only the numbers whose places are certain. */
  line: LineEntry[];
};

export type Explanation = {
  /** One thought on each line. */
  text: string[];
  /** What makes the pair certain. There are none if nothing does, or if the answers already name what does. */
  techniques: string[];
  /** The words in the text that name what the step is about, such as "20 in the line". */
  focus: string;
  /** Everything that the grid number, or the part of the line, could be paired with. */
  options: ExplainedOption[];
  answers: ExplanationAnswer[];
  /** What to say about adding numbers to the line. This is empty if the pair's numbers go straight in. */
  lineNotes: string[];
};

/** One of the possible pairs, to show in the same way as the table does. */
export type ExplainedOption = {
  heading: string;
  pair: NumberPair;
  /** This is null for a pair that is not shown from the side of one of its grid numbers. */
  operation: Operation | null;
  state: ChoiceState;
};

/** What happens to the other options, with those that have the same answer put together. */
export type ExplanationAnswer = {
  question: string;
  answer: string[];
  /** The techniques that the answer relies on, if it takes any. */
  techniques: string[];
};

type Reason = {
  reason: string[];
  /** The techniques that the reason relies on, if it takes any. */
  techniques: string[];
};

/** A pair that cannot be used, and why. */
export type RuledOutPair = Reason & { pair: NumberPair };

/** A possible pair, and how to show it. */
type ExplainedPair = {
  pair: NumberPair;
  state: ChoiceState;
  /** This is null if there is nothing to say, such as when a pair's numbers are plainly taken. */
  answer: (Reason & { questionWord: "Why not" | "What about" }) | null;
};

/** Which pair comes next, and what makes it the right one. */
type Decision = {
  title: string;
  /** The grid number, or the part of the line, that the pair is chosen for. */
  subject: Subject;
  placed: PairPlacement;
  /** Whatever this step rules out, in order. */
  ruledOut: RuledOutPair[];
  text: string[];
  /** What makes the pair certain, once the others are ruled out. */
  techniques: string[];
  /** What to say about the other pairs that could still be used. */
  otherPairsLeft: RuledOutPair[];
};

/**
 * Finds a way to reach one particular solution, one pair at a time. The other solutions only matter where nothing
 * is certain, because that is where they go different ways.
 */
export function explainSolution(
  startingState: SolverState,
  solution: NumberPair[],
  allSolutions: NumberPair[][],
  showcasedTechnique?: string,
): SolutionStage[] {
  const stages: SolutionStage[] = [];
  let ruledOutEarlier: RuledOutPair[] = [];
  let state = startingState;
  let line = startingState.line;
  while (state.placed.length < countPairs(state.puzzle)) {
    const decision =
      findCertainPair(state, showcasedTechnique) ??
      choosePair(state, solution, allSolutions);
    const explanation = explainDecision(state, decision, ruledOutEarlier);
    const numbersPlacedEarlier = listPairNumbers(state.placed);
    const pairsRuledOutNow = decision.ruledOut.map(({ pair }) => pair);
    state = placePairAndUpdateLine(
      eliminateCandidates(state, pairsRuledOutNow),
      decision.placed,
    );
    const nextLine = fillCertainBlanks(line, listPairNumbers(state.placed));
    // Later stages point back to this one instead of explaining it all again.
    const reasonFromNowOn = [`Already ruled out in step ${stages.length + 1}.`];
    ruledOutEarlier = [
      ...ruledOutEarlier,
      ...pairsRuledOutNow.map((pair) => ({
        pair,
        reason: reasonFromNowOn,
        techniques: [],
      })),
    ];
    stages.push({
      title: decision.title,
      explanation: {
        ...explanation,
        lineNotes: explainLineChanges(
          line,
          nextLine,
          numbersPlacedEarlier,
          decision.placed,
        ),
      },
      placed: decision.placed,
      ruledOut: pairsRuledOutNow,
      placedSoFar: state.placed,
      ruledOutSoFar: ruledOutEarlier.map(({ pair }) => pair),
      line: nextLine,
    });
    line = nextLine;
  }
  return stages;
}

/** Says which numbers have to wait before they can go in the line, and which no longer have to. */
function explainLineChanges(
  line: LineEntry[],
  nextLine: LineEntry[],
  numbersPlacedEarlier: number[],
  { smaller, larger }: NumberPair,
): string[] {
  const heldEarlier = removeNumbers(
    numbersPlacedEarlier,
    findGivenNumbers(line),
  );
  const heldNow = removeNumbers(
    [smaller, larger, ...numbersPlacedEarlier],
    findGivenNumbers(nextLine),
  );
  const newlyHeld = removeNumbers(heldNow, heldEarlier);
  const released = removeNumbers(heldEarlier, heldNow);
  const newestFirst = [...newlyHeld, ...removeNumbers(heldNow, newlyHeld)];
  const heldNames = joinWords(newestFirst.map(String), "and");
  const holding = `We're currently holding ${heldNames}.`;
  const notes: string[] = [];
  if (newlyHeld.length === 2) {
    notes.push(
      "We cannot be sure where either number goes in the bottom strip yet, " +
        `so we'll hold them for now. ${holding}`,
    );
  } else if (newlyHeld.length === 1) {
    const [held] = newlyHeld;
    const other = held === smaller ? larger : smaller;
    const unusedLineNumbers = removeNumbers(
      findGivenNumbers(line),
      numbersPlacedEarlier,
    );
    const whereOtherGoes = unusedLineNumbers.includes(other)
      ? "is already in the bottom strip"
      : "can be placed in the bottom strip";
    const areEqual = smaller === larger;
    notes.push(
      `${areEqual ? "One " : ""}${other} ${whereOtherGoes}, but we do not ` +
        `have enough information to place ${areEqual ? "the other " : ""}` +
        `${held} yet. ${holding}`,
    );
  }
  if (released.length > 0) {
    const whatWasHeld =
      released.length === 1
        ? "a number to the bottom strip that we were holding from a previous " +
          "step"
        : "some numbers to the bottom strip that we were holding from " +
          "previous steps";
    notes.push(
      `We now know enough to add ${whatWasHeld}: ` +
        `${joinWords(released.map(String), "and")}.`,
    );
  }
  return notes;
}

/** Takes one copy of each number out of the list. */
function removeNumbers(numbers: number[], numbersToRemove: number[]): number[] {
  const remainingNumbers = [...numbers];
  for (const number of numbersToRemove) {
    const index = remainingNumbers.indexOf(number);
    if (index !== -1) {
      remainingNumbers.splice(index, 1);
    }
  }
  return remainingNumbers;
}

/** Finds a pair that every solution needs, or returns null if that takes more reasoning than a person could follow. */
function findCertainPair(
  state: SolverState,
  showcasedTechnique?: string,
): Decision | null {
  const stage = findNextStage(state, showcasedTechnique);
  if (stage === null) {
    return null;
  }
  const { placing, placingRating, eliminations } = stage;
  const [placed] = placing.placed;
  const subject = placing.subject!;
  const ruledOut = eliminations.flatMap((elimination) =>
    explainElimination(elimination, subject),
  );
  const rivalCount = findPairsForSubject(
    ruledOut.map(({ pair }) => pair),
    subject,
  ).length;
  return {
    title: describePairing(placed, subject),
    subject,
    placed,
    ruledOut,
    text: placing.explain(placed, rivalCount),
    techniques: [placingRating.name],
    otherPairsLeft: [],
  };
}

function explainElimination(
  { technique, deduction }: Elimination,
  subject: Subject,
): RuledOutPair[] {
  const { eliminated, explain, contradiction } = deduction;
  const techniques = (technique.combinedRatings ?? [technique]).map(
    ({ name }) => name,
  );
  return eliminated.map((pair) => ({
    pair,
    reason:
      contradiction === undefined
        ? explain(pair)
        : explainContradiction(contradiction, chooseSide(pair, subject)),
    techniques,
  }));
}

/** Several techniques can rule out the same pair, but one reason is enough. */
function keepFirstReasons(ruledOut: RuledOutPair[]): RuledOutPair[] {
  return ruledOut.filter(
    ({ pair }, index) =>
      ruledOut.findIndex((other) => haveSameNumbers(other.pair, pair)) ===
      index,
  );
}

/** Describes a pair from the side of the grid number that the step is about, if it is one of the pair's numbers. */
function chooseSide(pair: NumberPair, subject: Subject): number {
  const isAboutSubject =
    "gridNumber" in subject && usesGridNumber(pair, subject.gridNumber);
  return isAboutSubject ? subject.gridNumber : pair.smaller + pair.larger;
}

/** Follows the solution where more than one pair could come next. */
function choosePair(
  state: SolverState,
  solution: NumberPair[],
  allSolutions: NumberPair[][],
): Decision {
  const eliminations = findEveryElimination(state);
  const { gridNumber, options } = findGridNumberWithFewestOptions(
    ruleOut(state, eliminations),
  );
  const subject = { gridNumber };
  const pairsStillToFind = removePairs(solution, state.placed);
  const placed = options.find((option) =>
    includesPair(pairsStillToFind, option),
  )!;
  const solutionsLeft = allSolutions.filter((anySolution) =>
    includesEveryCopy(anySolution, state.placed),
  );
  const isUsedIn = (anySolution: NumberPair[], option: NumberPair) =>
    includesEveryCopy(anySolution, [...state.placed, option]);
  const leadsToSolution = (option: NumberPair) =>
    solutionsLeft.some((anySolution) => isUsedIn(anySolution, option));
  const isOnlyInSomeSolutions = !solutionsLeft.every((anySolution) =>
    isUsedIn(anySolution, placed),
  );

  const otherOptions = options.filter((option) => option !== placed);
  const otherPairsStillToFind = removePairs(pairsStillToFind, [placed]);
  const describeUse = (pair: NumberPair) =>
    includesPair(otherPairsStillToFind, pair)
      ? `This solution uses that as well, for another ${gridNumber} in ` +
        "the grid."
      : "Other solutions use that.";

  const ruledOut = [
    ...keepFirstReasons(
      eliminations.flatMap((elimination) =>
        explainElimination(elimination, subject),
      ),
    ).filter(({ pair }) => usesGridNumber(pair, gridNumber)),
    ...otherOptions
      .filter((pair) => !leadsToSolution(pair))
      .map((pair) => ({
        pair,
        reason: ["Every way of carrying on from there fails."],
        techniques: [],
      })),
  ];

  const introduction =
    "There's no deductive technique we can use here other than to just try " +
    "each pair and see where it leads.";
  const reassurance =
    "Fortunately in this case, every option leads to a solution.";
  const name = describeCopy(state, gridNumber);
  const partner = describePartner(gridNumber, placed);
  return {
    title:
      `${isOnlyInSomeSolutions ? "Choose" : "Try"}: ` +
      `${describePairing(placed, subject)}`,
    subject,
    placed,
    ruledOut,
    text: [
      ruledOut.length === 0 ? `${introduction} ${reassurance}` : introduction,
      isOnlyInSomeSolutions
        ? `${capitalise(name)} could pair with several numbers. This ` +
          `solution uses ${partner}.`
        : `For ${name}, ${partner} leads to a solution.`,
    ],
    techniques: [],
    otherPairsLeft: otherOptions.filter(leadsToSolution).map((pair) => ({
      pair,
      reason: [describeUse(pair)],
      techniques: [],
    })),
  };
}

function explainDecision(
  state: SolverState,
  decision: Decision,
  ruledOutEarlier: RuledOutPair[],
): Omit<Explanation, "lineNotes"> {
  const { subject, placed, text, techniques } = decision;
  const otherPairs = findOtherPotentialPairs(state, subject, placed);
  const explainedPairs = explainOtherPairs(
    state,
    decision,
    otherPairs,
    ruledOutEarlier,
  );
  // This is the order that the table lists them in.
  const allPairs = findPotentialPairs(state.puzzle, subject);
  const findPosition = ({ pair }: ExplainedPair) =>
    allPairs.findIndex((otherPair) => haveSameNumbers(otherPair, pair));
  const pairsInOrder = [
    ...explainedPairs,
    { pair: placed, state: "paired" as const, answer: null },
  ].sort((first, second) => findPosition(first) - findPosition(second));
  const answers = arrangeAnswers(state, decision, pairsInOrder);
  return {
    text,
    techniques: leaveOutCoveredTechniques(techniques, answers),
    focus: findFocus(text, subject),
    options: pairsInOrder.map((explainedPair) =>
      createOption(explainedPair, subject),
    ),
    answers,
  };
}

/** Naming a technique again adds nothing, and nor does saying that the rest are ruled out if the answers name how. */
function leaveOutCoveredTechniques(
  techniques: string[],
  answers: ExplanationAnswer[],
): string[] {
  const namesInAnswers = answers.flatMap((answer) => answer.techniques);
  return techniques.filter((name) =>
    name === restRuledOut.name
      ? namesInAnswers.length === 0
      : !namesInAnswers.includes(name),
  );
}

function findFocus(text: string[], subject: Subject): string {
  return listNames(subject).find((name) =>
    text.some((line) => line.includes(name)),
  )!;
}

/** Lists each way that the text could name what a step is about. */
function listNames(subject: Subject): string[] {
  if ("gridNumber" in subject) {
    const { gridNumber } = subject;
    return [
      `${gridNumber} in the grid`,
      `${gridNumber} left in the grid`,
      `${gridNumber}s in the grid`,
      `${gridNumber}s from the grid`,
    ];
  }
  if (subject.blankCount === 0) {
    return [
      `${subject.lowest} in the bottom strip`,
      `${subject.lowest}s in the bottom strip`,
    ];
  }
  return [describeBlanks(subject).replace("the ", "")];
}

/** Explains the pairs that use the grid number that the title starts with, and then the rest. */
function arrangeAnswers(
  state: SolverState,
  { subject, placed, ruledOut }: Decision,
  explainedPairs: ExplainedPair[],
): ExplanationAnswer[] {
  const mainNumber = chooseSide(placed, subject);
  const usesMainNumber = ({ pair }: { pair: NumberPair }) =>
    usesGridNumber(pair, mainNumber);
  const usesOtherNumbers = ({ pair }: { pair: NumberPair }) =>
    !usesGridNumber(pair, mainNumber);
  const pairsElsewhere = findPairsElsewhere(ruledOut, subject);
  return [usesMainNumber, usesOtherNumbers].flatMap((isWanted) => [
    ...createAnswers(explainedPairs.filter(isWanted), subject),
    ...explainPairsElsewhere(state, pairsElsewhere.filter(isWanted)),
  ]);
}

/** Techniques sometimes depend on ruling out pairs for other parts of the puzzle, so those need a reason too. */
function findPairsElsewhere(
  ruledOut: RuledOutPair[],
  subject: Subject,
): RuledOutPair[] {
  const pairsForSubject = findPairsForSubject(
    ruledOut.map(({ pair }) => pair),
    subject,
  );
  return ruledOut.filter(({ pair }) => !includesPair(pairsForSubject, pair));
}

function explainPairsElsewhere(
  state: SolverState,
  ruledOutElsewhere: RuledOutPair[],
): ExplanationAnswer[] {
  return groupByReason(ruledOutElsewhere, ({ reason }) => reason).map(
    ({ reason, items }) => {
      const pairings = items.map(({ pair }) => {
        const sum = pair.smaller + pair.larger;
        return (
          `${describeRepeat(state.placed, pair)}${sum} pair with ` +
          `${describePartner(sum, pair)}`
        );
      });
      return {
        question: `Why can't ${joinWords(pairings, "or")}?`,
        answer: reason,
        techniques: items[0].techniques,
      };
    },
  );
}

function explainOtherPairs(
  state: SolverState,
  { subject, ruledOut, otherPairsLeft }: Decision,
  otherPairs: NumberPair[],
  ruledOutEarlier: RuledOutPair[],
): ExplainedPair[] {
  const findExplanation = (explanations: RuledOutPair[], pair: NumberPair) =>
    explanations.find((explanation) => haveSameNumbers(explanation.pair, pair));
  const explainedPairs = otherPairs.map((pair): ExplainedPair => {
    if (!includesPair(state.candidates, pair)) {
      const failure = explainFailure(state, pair, ruledOutEarlier);
      return {
        pair,
        state: "disabled",
        answer: failure && { questionWord: "Why not", ...failure },
      };
    }
    const ruledOutNow = findExplanation(ruledOut, pair);
    if (ruledOutNow !== undefined) {
      const { reason, techniques } = ruledOutNow;
      return {
        pair,
        state: "unpaired",
        answer: { questionWord: "Why not", reason, techniques },
      };
    }
    const reason = findExplanation(otherPairsLeft, pair)?.reason;
    return {
      pair,
      state: "unpaired",
      answer:
        reason === undefined
          ? null
          : { questionWord: "What about", reason, techniques: [] },
    };
  });
  // Where the line has several pairs left, the text lists them, so those that are already used only distract from it.
  const pairsLeft = otherPairs.filter(
    (pair) =>
      includesPair(state.candidates, pair) &&
      findExplanation(ruledOut, pair) === undefined,
  );
  const canLeaveOutUsedPairs =
    pairsLeft.length > 0 && !("gridNumber" in subject);
  return canLeaveOutUsedPairs
    ? explainedPairs.filter(
        ({ pair }) => findUsedUpNumber(state, pair) === undefined,
      )
    : explainedPairs;
}

function createAnswers(
  explainedPairs: ExplainedPair[],
  subject: Subject,
): ExplanationAnswer[] {
  const describe = (pair: NumberPair) =>
    "gridNumber" in subject
      ? describePartner(subject.gridNumber, pair)
      : describePair(pair);
  const pairsWithAnswers = explainedPairs.filter(
    ({ answer }) => answer !== null,
  );
  return groupByReason(pairsWithAnswers, ({ answer }) => answer!.reason).map(
    ({ reason, items }) => {
      const names = joinWords(
        items.map(({ pair }) => describe(pair)),
        "or",
      );
      const { questionWord, techniques } = items[0].answer!;
      return {
        question: `${questionWord} ${names}?`,
        answer: reason,
        techniques,
      };
    },
  );
}

/** A pair for part of the line is headed by both of its grid numbers. */
function createOption(
  { pair, state }: ExplainedPair,
  subject: Subject,
): ExplainedOption {
  if (!("gridNumber" in subject)) {
    const heading =
      `${pair.smaller + pair.larger} & ` + `${pair.smaller * pair.larger}`;
    return { heading, pair, operation: null, state };
  }
  const heading = String(findPartnerNumber(subject.gridNumber, pair));
  return {
    heading,
    pair,
    operation: findPartnerOperation(pair, subject.gridNumber),
    state,
  };
}

/** Gives the simplest reason why a pair can no longer be used, or null if its numbers are simply taken. */
function explainFailure(
  state: SolverState,
  pair: NumberPair,
  ruledOutEarlier: RuledOutPair[],
): Reason | null {
  const usedUpNumber = findUsedUpNumber(state, pair);
  if (usedUpNumber !== undefined) {
    const isTaken = countUnsolvedCopies(state, usedUpNumber) === 0;
    return isTaken
      ? null
      : {
          reason: [
            `This needs two ${usedUpNumber}s from the grid, but there's ` +
              "only one left.",
          ],
          techniques: [],
        };
  }
  if (!pairsFitLine(state, [pair])) {
    return {
      reason: [`${capitalise(describeLackOfRoom(state, pair))}.`],
      techniques: [lineFit.name],
    };
  }
  return (
    ruledOutEarlier.find((ruledOut) => haveSameNumbers(ruledOut.pair, pair)) ??
    null
  );
}

/** Finds a grid number in the pair that has too few copies left to use. */
function findUsedUpNumber(
  state: SolverState,
  { smaller, larger }: NumberPair,
): number | undefined {
  const sum = smaller + larger;
  const product = smaller * larger;
  const copiesNeeded = sum === product ? 2 : 1;
  return [sum, product].find(
    (gridNumber) => countUnsolvedCopies(state, gridNumber) < copiesNeeded,
  );
}

/** Starts with the grid number that the step is about. */
function describePairing(pair: NumberPair, subject: Subject): string {
  const gridNumber = chooseSide(pair, subject);
  return `${gridNumber} pairs with ${describePartner(gridNumber, pair)}`;
}

/** Takes one copy of each pair out of the list. */
function removePairs(
  pairs: NumberPair[],
  pairsToRemove: NumberPair[],
): NumberPair[] {
  const remainingPairs = [...pairs];
  for (const pairToRemove of pairsToRemove) {
    const index = remainingPairs.findIndex((pair) =>
      haveSameNumbers(pair, pairToRemove),
    );
    if (index !== -1) {
      remainingPairs.splice(index, 1);
    }
  }
  return remainingPairs;
}

function includesEveryCopy(
  pairs: NumberPair[],
  wantedPairs: NumberPair[],
): boolean {
  return (
    removePairs(pairs, wantedPairs).length === pairs.length - wantedPairs.length
  );
}
