import { findDeadEnd } from "../deadEnd.ts";
import { findGivenNumberNeeds, findPairsThatSupply } from "../lineNeeds.ts";
import {
  findDifferentPairs,
  haveSameNumbers,
  includesPair,
} from "../../puzzle/puzzle.ts";
import type { PairPlacement } from "../../puzzle/puzzle.ts";
import {
  countUnsolvedCopies,
  findOptionsForGridNumber,
  findUnsolvedGridNumbers,
  tryPlacingPairs,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  describeClash,
  explainEveryPossibility,
  explainFirstClash,
  explainWithLostPairs,
  isInSizeRange,
  listPairs,
} from "./technique.ts";
import type { Deduction, Rating, SizeRange, Technique } from "./technique.ts";

/** Two pairs, exactly one of which must be used. */
type EitherOrChoice = [PairPlacement, PairPlacement];

/** Either every pair of the first colour is used, or every pair of the second. */
type TwoColours = [PairPlacement[], PairPlacement[]];

/**
 * Some numbers have only two possible pairs, so ruling one out confirms the other. Linking these
 * choices gives two colours of pairs, where one whole colour must be right. A colour that leads to a
 * dead end is wrong, and a pair that clashes with both colours is wrong too.
 */
export function createColouring({
  name,
  level,
  colouredPairs,
}: Rating & { colouredPairs: SizeRange }): Technique {
  return {
    name,
    family: "Colouring",
    level,
    *findDeductions(state) {
      for (const twoColours of colourPairs(state)) {
        if (isInSizeRange(twoColours.flat().length, colouredPairs)) {
          yield* compareColours(state, twoColours);
        }
      }
    },
  };
}

function* compareColours(
  state: SolverState,
  [firstColour, secondColour]: TwoColours,
): Generator<Deduction> {
  const stateWithFirstColour = tryColour(state, firstColour);
  const stateWithSecondColour = tryColour(state, secondColour);
  // Both can be wrong when this is part of a chain, because the pair that the chain supposes might be wrong.
  if (stateWithFirstColour === null) {
    yield ruleOutColour(state, firstColour, secondColour);
  }
  if (stateWithSecondColour === null) {
    yield ruleOutColour(state, secondColour, firstColour);
  }
  if (stateWithFirstColour === null || stateWithSecondColour === null) {
    return;
  }

  const eliminated = state.candidates.filter(
    (candidate) =>
      !isPossibleIn(stateWithFirstColour, candidate) &&
      !isPossibleIn(stateWithSecondColour, candidate),
  );
  if (eliminated.length === 0) {
    return;
  }
  yield {
    explain: (pair) => {
      const clashes = explainEveryPossibility([
        {
          description: "it's the first way",
          problem: describeClash(stateWithFirstColour, pair),
        },
        {
          description: "it's the other way",
          problem: describeClash(stateWithSecondColour, pair),
        },
      ]);
      return [
        ...describeTwoPossibilities(state, firstColour, secondColour),
        ...clashes,
      ];
    },
    placed: [],
    eliminated,
  };
}

/** Places every pair of one colour, or returns null if that is impossible or leads to a dead end. */
function tryColour(
  state: SolverState,
  colour: PairPlacement[],
): SolverState | null {
  const nextState = tryPlacingPairs(state, colour);
  return nextState !== null && findDeadEnd(nextState) === null
    ? nextState
    : null;
}

function ruleOutColour(
  state: SolverState,
  wrongColour: PairPlacement[],
  otherColour: PairPlacement[],
): Deduction {
  return {
    explain: () => [
      ...describeTwoPossibilities(state, otherColour, wrongColour),
      `That's impossible. ${explainProblem(state, wrongColour)}`,
    ],
    placed: [],
    eliminated: wrongColour,
  };
}

function describeTwoPossibilities(
  state: SolverState,
  first: PairPlacement[],
  second: PairPlacement[],
): string[] {
  return [
    "There are only two ways to go here, because some numbers in the grid " +
      "or the bottom strip are down to two pairs each.",
    `One way is ${listPairs(state, first)}.`,
    `The other way is ${listPairs(state, second)}.`,
  ];
}

/** Without a dead end, the pairs of the colour could not even be placed. */
function explainProblem(
  state: SolverState,
  wrongColour: PairPlacement[],
): string {
  const finalState = tryPlacingPairs(state, wrongColour);
  const deadEnd = finalState && findDeadEnd(finalState);
  if (finalState === null || deadEnd === null) {
    return explainFirstClash(state, wrongColour);
  }
  return explainWithLostPairs(
    `It would mean that ${deadEnd.problem}`,
    finalState,
    deadEnd.subject,
    state.candidates,
  );
}

function isPossibleIn(state: SolverState, candidate: PairPlacement): boolean {
  return (
    includesPair(state.placed, candidate) ||
    includesPair(state.candidates, candidate)
  );
}

/** Pairs that are not linked, even through other pairs, are coloured separately. */
function colourPairs(state: SolverState): TwoColours[] {
  const choices = findEitherOrChoices(state);
  const separateColours: TwoColours[] = [];
  for (const [startingPair] of choices) {
    const isAlreadyColoured = includesPair(
      separateColours.flat(2),
      startingPair,
    );
    if (!isAlreadyColoured) {
      separateColours.push(colourLinkedPairs(choices, startingPair));
    }
  }
  return separateColours;
}

/** Follows the links between choices, switching colour each time. */
function colourLinkedPairs(
  choices: EitherOrChoice[],
  startingPair: PairPlacement,
): TwoColours {
  const firstColour = [startingPair];
  const secondColour: PairPlacement[] = [];
  const colouredPairs = [startingPair];
  // Newly coloured pairs join the end of the list, so their links are followed too.
  for (const pair of colouredPairs) {
    const otherColour = includesPair(firstColour, pair)
      ? secondColour
      : firstColour;
    const newPairs = findLinkedPairs(choices, pair).filter(
      (linkedPair) => !includesPair(colouredPairs, linkedPair),
    );
    otherColour.push(...newPairs);
    colouredPairs.push(...newPairs);
  }
  return [firstColour, secondColour];
}

/** Finds each pair that must be used if this one is not. */
function findLinkedPairs(
  choices: EitherOrChoice[],
  pair: PairPlacement,
): PairPlacement[] {
  const choicesWithPair = choices.filter((choice) =>
    includesPair(choice, pair),
  );
  const linkedPairs = choicesWithPair.map(([first, second]) =>
    haveSameNumbers(first, pair) ? second : first,
  );
  return findDifferentPairs(linkedPairs);
}

function findEitherOrChoices(state: SolverState): EitherOrChoice[] {
  const optionLists = [
    ...listOptionsForSingleGridNumbers(state),
    ...listOptionsForSingleLineNumbers(state),
  ];
  const listsOfTwo = optionLists.filter(
    (options): options is EitherOrChoice => options.length === 2,
  );
  // A second copy of a line number could go in a blank, so check that using both really is impossible.
  return listsOfTwo.filter(
    (options) => tryPlacingPairs(state, options) === null,
  );
}

/** Lists the options for each grid number that has only one copy left to solve. */
function listOptionsForSingleGridNumbers(
  state: SolverState,
): PairPlacement[][] {
  const singleGridNumbers = findUnsolvedGridNumbers(state).filter(
    (gridNumber) => countUnsolvedCopies(state, gridNumber) === 1,
  );
  return singleGridNumbers.map((gridNumber) =>
    findOptionsForGridNumber(state, gridNumber),
  );
}

/** Lists the options for each given line number that has only one copy left to use. */
function listOptionsForSingleLineNumbers(
  state: SolverState,
): PairPlacement[][] {
  const singleNumberNeeds = findGivenNumberNeeds(state).filter(
    (need) => need.missingCount === 1,
  );
  return singleNumberNeeds.map((need) =>
    findDifferentPairs(findPairsThatSupply(state, need)),
  );
}
