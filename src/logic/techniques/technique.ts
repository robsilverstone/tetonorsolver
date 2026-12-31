import {
  countMostNumbersSupplied,
  countNumbersSupplied,
  describeHelp,
  describeLostSource,
  describeNeed,
  findPairsThatSupply,
  findRequiredPair,
  spellOut,
} from "../lineNeeds.ts";
import type { LineNeed } from "../lineNeeds.ts";
import {
  findCandidatePlacements,
  findDifferentPairs,
  haveSameNumbers,
  includesPair,
  listPairNumbers,
  numbersFitLine,
  usesGridNumber,
} from "../../puzzle/puzzle.ts";
import type {
  LineSlot,
  NumberPair,
  PairPlacement,
  Puzzle,
} from "../../puzzle/puzzle.ts";
import {
  countSolvableCopies,
  countUnsolvedCopies,
  pairsFitLine,
  tryPlacingPairs,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import type { Contradiction } from "./chain.ts";

/** The hardest that anything can be. */
const HIGHEST_LEVEL = 8;

/** Something that a person could notice, and how hard it is to notice, from 0 to 8. */
export type Rating = {
  name: string;
  level: number;
};

/** Needing several things at once is harder than any of them alone, so each extra one adds a level. */
export function combineLevels(levels: number[]): number {
  const extraCount = levels.length - 1;
  return Math.min(Math.max(...levels) + extraCount, HIGHEST_LEVEL);
}

export type Deduction = {
  /**
   * Says why one of the placed pairs is certain, or why one of the eliminated pairs is impossible, with one
   * thought on each line. This is only worked out when it is needed, because chains try out many pairs
   * without explaining them all. The rival count is how many other options were ruled out just now to reach
   * this deduction, so that they are not described as ruled out already.
   */
  explain: (pair: PairPlacement, rivalCount?: number) => string[];
  /** The part of the puzzle that this settles. Ruling pairs out does not settle anything by itself. */
  subject?: Subject;
  /** Pairs that must be part of the solution. */
  placed: PairPlacement[];
  /** Candidates that cannot be part of the solution. */
  eliminated: PairPlacement[];
  /** What goes wrong with the eliminated pair, if it was ruled out by supposing it. */
  contradiction?: Contradiction;
};

/** A grid number, or a part of the line, that needs a pair. */
export type Subject = { gridNumber: number } | LineNeed;

/** Larger groups are harder to spot, so a technique can be split up by how much there is to notice. */
export type SizeRange = { fewest: number; most: number };

export function isInSizeRange(
  size: number,
  { fewest, most }: SizeRange,
): boolean {
  return fewest <= size && size <= most;
}

/** A way to rule pairs out. */
export type Technique = Rating & {
  /** What techniques that only differ in size have in common, such as "Closed group". */
  family: string;
  /** The rows of the difficulty table that this combines, if it has no row of its own. */
  combinedRatings?: Rating[];
  /**
   * Finds every deduction that this technique can make, one at a time. If only some pairs matter, a slow technique can
   * leave out the rest.
   */
  findDeductions: (
    state: SolverState,
    pairsThatMatter?: NumberPair[],
  ) => Iterable<Deduction>;
};

export function findPairsForSubject<Pair extends NumberPair>(
  pairs: Pair[],
  subject: Subject,
): Pair[] {
  const pairsForSubject = pairs.filter((pair) =>
    "gridNumber" in subject
      ? usesGridNumber(pair, subject.gridNumber)
      : countNumbersSupplied(pair, subject) > 0,
  );
  return findDifferentPairs(pairsForSubject);
}

/** Finds every pair that goes with the subject and has room in the puzzle's line. */
export function findPotentialPairs(
  puzzle: Puzzle,
  subject: Subject,
): PairPlacement[] {
  return findPairsForSubject(findCandidatePlacements(puzzle), subject);
}

/**
 * Finds what the subject could be paired with instead. A pair that has already been found still counts if the grid
 * repeats both of its numbers, because it could be used again.
 */
export function findOtherPotentialPairs(
  state: SolverState,
  subject: Subject,
  pair: NumberPair,
): PairPlacement[] {
  return findPotentialPairs(state.puzzle, subject).filter((otherPair) => {
    const isFinished =
      includesPair(state.placed, otherPair) &&
      findTakenNumber(state, otherPair) !== undefined;
    return !haveSameNumbers(otherPair, pair) && !isFinished;
  });
}

/** Names a pair by its grid numbers, such as "38 with 336 (14 and 24)". */
export function describePair(pair: NumberPair): string {
  const sum = pair.smaller + pair.larger;
  return `${sum} with ${describePartner(sum, pair)}`;
}

/** Names what a grid number is paired with, such as "336 (14 and 24)". */
export function describePartner(gridNumber: number, pair: NumberPair): string {
  return (
    `${findPartnerNumber(gridNumber, pair)} (${pair.smaller} and ` +
    `${pair.larger})`
  );
}

export function findPartnerNumber(
  gridNumber: number,
  { smaller, larger }: NumberPair,
): number {
  return smaller + larger === gridNumber ? smaller * larger : smaller + larger;
}

/**
 * Lists each different pair once. Repeated grid numbers allow a pair to be used again, so "another" shows
 * that it does not mean one that is already placed.
 */
export function listPairs(
  state: SolverState,
  pairs: NumberPair[],
  lastJoin = "and",
): string {
  const descriptions = findDifferentPairs(pairs).map(
    (pair) => describeRepeat(state.placed, pair) + describePair(pair),
  );
  return joinWords(descriptions, lastJoin);
}

/** Says what cannot pair up, such as "38 in the grid can't pair with 192 (6 and 32)". */
export function describeRuledOut(
  placed: NumberPair[],
  pairs: NumberPair[],
): string {
  const descriptions = findDifferentPairs(pairs).map((pair) => {
    const sum = pair.smaller + pair.larger;
    return (
      `${describeRepeat(placed, pair)}${sum} in the grid can't pair with ` +
      `${describePartner(sum, pair)}`
    );
  });
  return joinWords(descriptions, "and");
}

export type ReasonGroup<Item> = {
  reason: string[];
  items: Item[];
};

/** Puts items together if they have the same reason, so that nothing is said twice. */
export function groupByReason<Item>(
  items: Item[],
  explain: (item: Item) => string[],
): ReasonGroup<Item>[] {
  const groups = new Map<string, ReasonGroup<Item>>();
  for (const item of items) {
    const reason = explain(item);
    const key = reason.join("\n");
    const group = groups.get(key) ?? { reason, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function describeRepeat(placed: NumberPair[], pair: NumberPair): string {
  return includesPair(placed, pair) ? "another " : "";
}

export function listGridNumbers(state: SolverState, cells: number[]): string {
  return joinWords(
    cells.map((cell) => String(state.puzzle.grid[cell])),
    "and",
  );
}

/** Joins words as a sentence would, such as "4, 5 and 6". */
export function joinWords(words: string[], lastJoin: string): string {
  if (words.length < 2) {
    return words.join("");
  }
  return (
    `${words.slice(0, -1).join(", ")} ${lastJoin} ` +
    `${words[words.length - 1]}`
  );
}

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Says why the line cannot hold both numbers of a pair as well as the pairs already placed. */
export function describeLackOfRoom(
  state: SolverState,
  { smaller, larger }: NumberPair,
): string {
  const placedNumbers = listPairNumbers(state.placed);
  const numberWithoutPlace = [smaller, larger].find(
    (number) => !numbersFitLine(state.slots, [...placedNumbers, number]),
  );
  if (numberWithoutPlace === undefined) {
    return smaller === larger
      ? `the bottom strip only has one place left for ${smaller}, and this ` +
          "needs two"
      : "there's only one place left in the bottom strip for " +
          `${smaller} and ${larger}`;
  }
  const hasPlace = state.slots.some((slot) =>
    canHold(slot, numberWithoutPlace),
  );
  if (!hasPlace) {
    return (
      `the bottom strip has no ${numberWithoutPlace}, and no blank where it ` +
      "could go"
    );
  }
  const fullPlaces = findFullPlaces(state, numberWithoutPlace);
  return fullPlaces === null
    ? `there's no room for ${numberWithoutPlace} in the bottom strip`
    : describeFullPlaces(numberWithoutPlace, fullPlaces);
}

/** Places in the line that are all taken, and the placed numbers that take them. */
type FullPlaces = {
  slots: LineSlot[];
  numbers: number[];
};

/** Finds the fewest places that show why there is no room for a number, or null if the problem is elsewhere. */
function findFullPlaces(state: SolverState, number: number): FullPlaces | null {
  const placedNumbers = listPairNumbers(state.placed).sort(
    (first, second) => first - second,
  );
  const lowestNumbers = [
    number,
    ...placedNumbers.filter((placedNumber) => placedNumber < number),
  ];
  const highestNumbers = [
    number,
    ...placedNumbers.filter((placedNumber) => placedNumber > number),
  ];
  const everyRange = lowestNumbers.flatMap((lowest) =>
    highestNumbers.map((highest) => ({ lowest, highest })),
  );
  const everyFullPlaces = everyRange
    .map((range): FullPlaces => {
      const numbers = placedNumbers.filter((placedNumber) =>
        canHold(range, placedNumber),
      );
      const slots = state.slots.filter((slot) =>
        [number, ...numbers].some((anyNumber) => canHold(slot, anyNumber)),
      );
      return { slots, numbers };
    })
    .filter(({ slots, numbers }) => slots.length === numbers.length);
  const canAllHoldNumber = ({ slots }: FullPlaces) =>
    slots.every((slot) => canHold(slot, number));
  const simplestPlaces = everyFullPlaces.filter(canAllHoldNumber);
  const choices = simplestPlaces.length > 0 ? simplestPlaces : everyFullPlaces;
  const fewestFirst = choices.sort(
    (first, second) => first.slots.length - second.slots.length,
  );
  return fewestFirst.at(0) ?? null;
}

function describeFullPlaces(
  number: number,
  { slots, numbers }: FullPlaces,
): string {
  const count = slots.length;
  if (numbers.every((otherNumber) => otherNumber === number)) {
    return count === 1
      ? `the bottom strip only has room for one ${number}, which is ` +
          "already used"
      : `the bottom strip only has room for ${spellOut(count)} ` +
          `${number}s, which are already used`;
  }
  const numberList = joinWords(numbers.map(String), "and");
  if (!slots.every((slot) => canHold(slot, number))) {
    const lowest = Math.min(number, ...numbers);
    const highest = Math.max(number, ...numbers);
    return (
      `there's no room for ${number}: the bottom strip only has ` +
      `${spellOut(count)} places for numbers from ` +
      `${lowest} to ${highest}, and they've already been taken by ` +
      numberList
    );
  }
  return count === 1
    ? `the only place for ${number} in the bottom strip has already been ` +
        `taken by ${numberList}`
    : `the only places for ${number} in the bottom strip have already been ` +
        `taken by ${numberList}`;
}

function canHold({ lowest, highest }: LineSlot, number: number): boolean {
  return lowest <= number && number <= highest;
}

/** Says why a pair is impossible in this state, once other pairs have been placed. */
export function describeClash(state: SolverState, pair: PairPlacement): string {
  const takenCell = [pair.sumCell, pair.productCell].find(
    (cell) => !state.unsolvedCells.includes(cell),
  );
  if (takenCell === undefined || !pairsFitLine(state, [pair])) {
    return describeLackOfRoom(state, pair);
  }
  return `the ${state.puzzle.grid[takenCell]} in the grid is already paired up`;
}

/** Says why several pairs cannot all be used, by placing them one at a time until one no longer fits. */
export function explainFirstClash(
  startingState: SolverState,
  pairs: PairPlacement[],
): string {
  let state = startingState;
  const pairsInPlace: PairPlacement[] = [];
  for (const pair of pairs) {
    const nextState = pairsFitLine(state, [pair])
      ? tryPlacingPairs(state, [pair])
      : null;
    if (nextState === null) {
      const clash =
        `${describePair(pair)} doesn't fit, because ` +
        `${describeClash(state, pair)}.`;
      const verb = pairsInPlace.length === 1 ? "is" : "are";
      return pairsInPlace.length === 0
        ? capitalise(clash)
        : `Once ${listPairs(startingState, pairsInPlace)} ${verb} in ` +
            `place, ${clash}`;
    }
    state = nextState;
    pairsInPlace.push(pair);
  }
  return "Those pairs can't all be used together.";
}

/** One of several possibilities, and why it makes a pair impossible. */
export type Possibility = {
  /** Such as "38 pairs with 336 (14 and 24)". */
  description: string;
  problem: string;
};

/** Goes through every possibility in turn, or all at once if they have the same problem. */
export function explainEveryPossibility(
  possibilities: Possibility[],
): string[] {
  const groups = groupByReason(possibilities, ({ problem }) => [problem]);
  if (groups.length === 1) {
    const [{ problem }] = possibilities;
    return [
      possibilities.length === 1
        ? `Then ${problem}.`
        : `Either way, ${problem}.`,
    ];
  }
  return groups.map(({ reason: [problem], items }) => {
    const descriptions = new Set(items.map(({ description }) => description));
    return `If ${[...descriptions].join(", or ")}, then ${problem}.`;
  });
}

/** Finds the pairs that part of the puzzle could have used before, but not any more. */
export function findLostPairs(
  state: SolverState,
  subject: Subject,
  pairsBefore: PairPlacement[],
): PairPlacement[] {
  return findPairsForSubject(pairsBefore, subject).filter(
    (pair) => !includesPair(state.candidates, pair),
  );
}

/** Follows a statement with the reason why part of the puzzle can no longer use the pairs it has lost. */
export function explainWithLostPairs(
  statement: string,
  state: SolverState,
  subject: Subject,
  pairsBefore: PairPlacement[],
): string {
  const lostPairs = findLostPairs(state, subject, pairsBefore);
  const takenPairs = lostPairs.filter(
    (pair) => findTakenNumber(state, pair) !== undefined,
  );
  const pairsWithoutRoom = lostPairs.filter(
    (pair) => !takenPairs.includes(pair) && !pairsFitLine(state, [pair]),
  );
  const roomProblems = explainPairsWithoutRoom(
    state,
    subject,
    pairsWithoutRoom,
  );
  if (takenPairs.length === 0) {
    return [`${statement}.`, ...roomProblems].join(" ");
  }

  const takenNumbers = [
    ...new Set(takenPairs.map((pair) => findTakenNumber(state, pair)!)),
  ];
  const whatIsTaken = describeTakenNumbers(state, takenNumbers);
  if (!("gridNumber" in subject)) {
    const lostSource = describeLostSource(
      subject,
      joinWords(takenPairs.map(describePair), "or"),
    );
    return [
      `${statement}.`,
      `${lostSource}, but ${whatIsTaken}.`,
      ...roomProblems,
    ].join(" ");
  }
  return pairsWithoutRoom.length === 0
    ? `${statement}, because ${whatIsTaken}.`
    : [`${statement}.`, `${capitalise(whatIsTaken)}.`, ...roomProblems].join(
        " ",
      );
}

function explainPairsWithoutRoom(
  state: SolverState,
  subject: Subject,
  pairs: PairPlacement[],
): string[] {
  const name = (pair: NumberPair) =>
    "gridNumber" in subject
      ? describePartner(subject.gridNumber, pair)
      : describePair(pair);
  return groupByReason(pairs, (pair) => [describeLackOfRoom(state, pair)]).map(
    ({ reason, items }) => {
      const verb = items.length === 1 ? "doesn't" : "don't";
      return (
        `${joinWords(items.map(name), "and")} ${verb} fit, because ` +
        `${reason}.`
      );
    },
  );
}

/** Says how much a repeated grid number still needs, such as "there are two 10s from the grid left to pair up". */
export function describeCopiesLeft(
  state: SolverState,
  gridNumber: number,
): string {
  return (
    `there are ${spellOut(countUnsolvedCopies(state, gridNumber))} ` +
    `${gridNumber}s from the grid left to pair up`
  );
}

/** Lists what a repeated grid number can be paired with, such as "two 7s (2 and 5) and 9 (1 and 9)". */
export function listPartnersLeft(
  state: SolverState,
  gridNumber: number,
  options: NumberPair[],
): string {
  const partners = options.map((option) => {
    const copyCount = countSolvableCopies(state, [option]);
    const partnerNumber = findPartnerNumber(gridNumber, option);
    const isRepeated = copyCount > 1 && partnerNumber !== gridNumber;
    return isRepeated
      ? `${spellOut(copyCount)} ${partnerNumber}s (${option.smaller} and ` +
          `${option.larger})`
      : describePartner(gridNumber, option);
  });
  return joinWords(partners, "and");
}

/** Says that a repeated grid number needs every partner it has left. */
export function describeExactPartners(
  state: SolverState,
  gridNumber: number,
  options: NumberPair[],
  rivalCount = 0,
): string {
  const partnerCount = spellOut(countSolvableCopies(state, options));
  const partners =
    rivalCount === 0
      ? `and exactly ${partnerCount} partners left for them`
      : `and exactly ${partnerCount} of the partners left for them work`;
  return (
    `${describeCopiesLeft(state, gridNumber)}, ${partners}: ` +
    `${listPartnersLeft(state, gridNumber, options)}`
  );
}

/** Finds a grid number in the pair that has no copies left to use. */
export function findTakenNumber(
  state: SolverState,
  { smaller, larger }: NumberPair,
): number | undefined {
  return [smaller + larger, smaller * larger].find(
    (gridNumber) => countUnsolvedCopies(state, gridNumber) === 0,
  );
}

function describeTakenNumbers(
  state: SolverState,
  takenNumbers: number[],
): string {
  const isOnlyOne =
    takenNumbers.length === 1 && countCopies(state, takenNumbers[0]) === 1;
  const names = takenNumbers.map((number) => describeEveryCopy(state, number));
  return (
    `${joinWords(names, "and")} in the grid ${isOnlyOne ? "is" : "are"} ` +
    "already paired up"
  );
}

function describeEveryCopy(state: SolverState, gridNumber: number): string {
  const copyCount = countCopies(state, gridNumber);
  if (copyCount === 1) {
    return `the ${gridNumber}`;
  }
  return copyCount === 2
    ? `both ${gridNumber}s`
    : `all ${spellOut(copyCount)} ${gridNumber}s`;
}

/** Names an unsolved grid number, and says which one is meant if the grid repeats it. */
export function describeCopy(state: SolverState, gridNumber: number): string {
  const copyCount = countCopies(state, gridNumber);
  const unsolvedCopyCount = countUnsolvedCopies(state, gridNumber);
  if (copyCount === 1) {
    return `the ${gridNumber} in the grid`;
  }
  if (unsolvedCopyCount === copyCount) {
    return `one of the ${gridNumber}s in the grid`;
  }
  if (unsolvedCopyCount > 1) {
    return `another ${gridNumber} in the grid`;
  }
  return copyCount === 2
    ? `the other ${gridNumber} in the grid`
    : `the last ${gridNumber} in the grid`;
}

function countCopies(state: SolverState, gridNumber: number): number {
  return state.puzzle.grid.filter((number) => number === gridNumber).length;
}

function explainNeed(need: LineNeed): string {
  return `${capitalise(describeNeed(need))}.`;
}

/** Finds a pair that part of the line has to use, or null if it still has a choice. */
export function findPairForNeed(
  state: SolverState,
  need: LineNeed,
): Deduction | null {
  const pair = findRequiredPair(state, need);
  if (pair === null) {
    return null;
  }
  return {
    explain: (_, rivalCount = 0) =>
      explainPairForLine(state, need, pair, rivalCount),
    subject: need,
    placed: [pair],
    eliminated: [],
  };
}

/** Says why only one of several options is left, following a statement of how many there were to start with. */
export function explainLastOption(
  statement: string,
  optionName: string,
  { optionCount, rivalCount }: { optionCount: number; rivalCount: number },
): string {
  if (rivalCount === 0) {
    return `${statement}, but ${optionName} is the only remaining option.`;
  }
  const ruledOutCount = optionCount - rivalCount - 1;
  if (ruledOutCount === 0) {
    return `${statement}, but only ${optionName} works.`;
  }
  const verb = ruledOutCount === 1 ? "has" : "have";
  return (
    `${statement}, and ${spellOut(ruledOutCount)} of them ${verb} ` +
    "already been ruled out. " +
    `Of the ones that are left, only ${optionName} works.`
  );
}

/** Says why a part of the line cannot do without this pair. */
function explainPairForLine(
  state: SolverState,
  need: LineNeed,
  pair: NumberPair,
  rivalCount: number,
): string[] {
  const whatIsNeeded = explainNeed(need);
  const otherPotentialPairs = findOtherPotentialPairs(state, need, pair);
  const pairsLeft = findPairsForSubject(state.candidates, need);
  if (otherPotentialPairs.length === 0) {
    const other =
      findPairsForSubject(state.placed, need).length > 0 ? "other " : "";
    return [
      whatIsNeeded,
      `The only ${other}pair in the grid that can ` +
        `${describeHelp(need)} is ${describePair(pair)}.`,
    ];
  }
  if (pairsLeft.length === 1) {
    const optionCount = otherPotentialPairs.length + 1;
    const statement =
      `${capitalise(spellOut(optionCount))} pairs in the grid could ` +
      `${describeHelp(need)}`;
    return [
      whatIsNeeded,
      explainLastOption(statement, listPairs(state, [pair]), {
        optionCount,
        rivalCount,
      }),
    ];
  }
  const otherPairs = findPairsThatSupply(state, need).filter(
    (otherPair) => !haveSameNumbers(otherPair, pair),
  );
  const mostSupplied = spellOut(countMostNumbersSupplied(otherPairs, need));
  const pairList = listPairs(state, pairsLeft);
  return [
    whatIsNeeded,
    rivalCount === 0
      ? `The pairs left in the grid that can ${describeHelp(need)} are ` +
        `${pairList}.`
      : `Of the pairs left in the grid that can ${describeHelp(need)}, ` +
        `only ${pairList} work.`,
    `Without ${describePair(pair)}, those pairs from the grid only ` +
      `have ${mostSupplied} of them, ` +
      "so it has to be used.",
  ];
}
