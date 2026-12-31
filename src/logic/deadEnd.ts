import {
  canMeetNeed,
  describeUnmetNeed,
  findCurrentNeed,
  findLineNeeds,
  spellOut,
} from "./lineNeeds.ts";
import type { LineNeed } from "./lineNeeds.ts";
import {
  countSolvableCopies,
  countUnsolvedCopies,
  findOptionsForGridNumber,
  findUnsolvedGridNumbers,
} from "./solverState.ts";
import type { SolverState } from "./solverState.ts";
import {
  describeCopiesLeft,
  describeCopy,
  listPartnersLeft,
} from "./techniques/technique.ts";
import type { Subject } from "./techniques/technique.ts";

/** A part of the puzzle that can no longer be solved. */
export type DeadEnd = {
  subject: Subject;
  problem: string;
};

/** Finds something that can no longer be solved, or returns null if nothing is visibly wrong. */
export function findDeadEnd(state: SolverState): DeadEnd | null {
  for (const gridNumber of findUnsolvedGridNumbers(state)) {
    const deadEnd = findDeadEndForGridNumber(state, gridNumber);
    if (deadEnd !== null) {
      return deadEnd;
    }
  }
  for (const need of findLineNeeds(state)) {
    const deadEnd = findDeadEndForNeed(state, need);
    if (deadEnd !== null) {
      return deadEnd;
    }
  }
  return null;
}

export function findEveryDeadEnd(state: SolverState): DeadEnd[] {
  const deadEnds = [
    ...findUnsolvedGridNumbers(state).map((gridNumber) =>
      findDeadEndForGridNumber(state, gridNumber),
    ),
    ...findLineNeeds(state).map((need) => findDeadEndForNeed(state, need)),
  ];
  return deadEnds.filter((deadEnd) => deadEnd !== null);
}

/** Checks one part of the puzzle, which may have changed since the subject was found. */
export function findDeadEndFor(
  state: SolverState,
  subject: Subject,
): DeadEnd | null {
  if ("gridNumber" in subject) {
    return findDeadEndForGridNumber(state, subject.gridNumber);
  }
  const need = findCurrentNeed(state, subject);
  return need === undefined ? null : findDeadEndForNeed(state, need);
}

function findDeadEndForGridNumber(
  state: SolverState,
  gridNumber: number,
): DeadEnd | null {
  const unsolvedCopyCount = countUnsolvedCopies(state, gridNumber);
  if (unsolvedCopyCount === 0) {
    return null;
  }
  const options = findOptionsForGridNumber(state, gridNumber);
  if (options.length === 0) {
    return {
      subject: { gridNumber },
      problem:
        `${describeCopy(state, gridNumber)} has nothing left ` + "to pair with",
    };
  }
  const solvableCopyCount = countSolvableCopies(state, options);
  if (solvableCopyCount >= unsolvedCopyCount) {
    return null;
  }
  const problem =
    `${describeCopiesLeft(state, gridNumber)}, but only enough ` +
    "partners left for " +
    `${spellOut(solvableCopyCount)} of them: ` +
    `${listPartnersLeft(state, gridNumber, options)}`;
  return { subject: { gridNumber }, problem };
}

function findDeadEndForNeed(
  state: SolverState,
  need: LineNeed,
): DeadEnd | null {
  return canMeetNeed(state, need)
    ? null
    : { subject: need, problem: describeUnmetNeed(state, need) };
}
