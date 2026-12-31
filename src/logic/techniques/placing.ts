import { findCurrentNeed, findLineNeeds } from "../lineNeeds.ts";
import {
  findOptionsForGridNumber,
  findUnsolvedGridNumbers,
  pairsFitLine,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { findPairForGridNumber } from "./onlyPairForGridNumber.ts";
import {
  findOtherPotentialPairs,
  findPairForNeed,
  findTakenNumber,
} from "./technique.ts";
import type { Deduction, Rating, Subject } from "./technique.ts";

const onlyEverOnePartner: Rating = {
  name: "Only pair for a grid number: only ever one partner",
  level: 0,
};
export const restRuledOut: Rating = {
  name: "Only pair for a grid number: the rest are ruled out",
  level: 0,
};
export const lineFit: Rating = {
  name: "Bottom strip fit: the rest visibly don't fit",
  level: 1,
};
const repeatedNumber: Rating = {
  name: "Only pair for a grid number: repeated number",
  level: 1,
};
const onlyPairForLineNumber: Rating = {
  name: "Only pair for a bottom strip number",
  level: 1,
};
const onlyPairForBlank: Rating = { name: "Only pair for a blank", level: 1 };
const onlyPairForSeveralBlanks: Rating = {
  name: "Only pair for a blank: several blanks",
  level: 3,
};

/** Each way that a pair can be certain once enough others are ruled out, with the easiest to spot first. */
export const placingRatings: Rating[] = [
  onlyEverOnePartner,
  restRuledOut,
  lineFit,
  repeatedNumber,
  onlyPairForLineNumber,
  onlyPairForBlank,
  onlyPairForSeveralBlanks,
];

/** Lists each part of the puzzle that still needs a pair. */
export function listSubjects(state: SolverState): Subject[] {
  return [
    ...findUnsolvedGridNumbers(state).map((gridNumber) => ({ gridNumber })),
    ...findLineNeeds(state),
  ];
}

/** Several blanks at once can only be settled by counting what every pair left could put in them. */
export function needsCounting(subject: Subject): boolean {
  return !("gridNumber" in subject) && subject.blankCount > 1;
}

/** Finds a pair that this part of the puzzle has to use, or null if it has a choice or needs nothing more. */
export function findPairForSubject(
  state: SolverState,
  subject: Subject,
): Deduction | null {
  if ("gridNumber" in subject) {
    return findPairForGridNumber(state, subject.gridNumber);
  }
  const need = findCurrentNeed(state, subject);
  return need === undefined ? null : findPairForNeed(state, need);
}

/** Finds every pair that is certain without counting blanks, with the easiest to spot first. */
export function findCertainPlacings(state: SolverState): Deduction[] {
  const placings = listSubjects(state)
    .filter((subject) => !needsCounting(subject))
    .map((subject) => findPairForSubject(state, subject))
    .filter((placing) => placing !== null);
  const findPosition = (placing: Deduction) =>
    placingRatings.indexOf(ratePlacing(state, placing));
  return placings.sort(
    (first, second) => findPosition(first) - findPosition(second),
  );
}

export function ratePlacing(state: SolverState, placing: Deduction): Rating {
  const subject = placing.subject!;
  if (!("gridNumber" in subject)) {
    return rateLinePlacing(subject.blankCount);
  }
  if (findOptionsForGridNumber(state, subject.gridNumber).length > 1) {
    return repeatedNumber;
  }
  const otherPairs = findOtherPotentialPairs(state, subject, placing.placed[0]);
  if (otherPairs.length === 0) {
    return onlyEverOnePartner;
  }
  // It is plain to see that a grid number is already paired up, but the line takes a closer look.
  const needsLine = otherPairs.some(
    (pair) =>
      findTakenNumber(state, pair) === undefined &&
      !pairsFitLine(state, [pair]),
  );
  return needsLine ? lineFit : restRuledOut;
}

function rateLinePlacing(blankCount: number): Rating {
  if (blankCount === 0) {
    return onlyPairForLineNumber;
  }
  return blankCount === 1 ? onlyPairForBlank : onlyPairForSeveralBlanks;
}
