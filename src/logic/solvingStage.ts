import { countPairs, haveSameNumbers } from "../puzzle/puzzle.ts";
import type { PairPlacement, Puzzle } from "../puzzle/puzzle.ts";
import {
  createInitialState,
  eliminateCandidates,
  placePairAndUpdateLine,
} from "./solverState.ts";
import type { SolverState } from "./solverState.ts";
import { eliminatingTechniques } from "./techniques/allTechniques.ts";
import {
  countDeductionEffort,
  countStages,
  createTechniqueLink,
  leaveOutUnneededLinks,
  rememberForEachStateAnd,
} from "./techniques/chain.ts";
import type { ChainLink } from "./techniques/chain.ts";
import {
  findCertainPlacings,
  findPairForSubject,
  listSubjects,
  needsCounting,
  ratePlacing,
} from "./techniques/placing.ts";
import { combineLevels, findPairsForSubject } from "./techniques/technique.ts";
import type {
  Deduction,
  Rating,
  Subject,
  Technique,
} from "./techniques/technique.ts";

/** A person should never have to follow more than this many stages of logic to find the next pair. */
export const MOST_STAGES_AT_ONCE = 5;

/** The next pair, with everything that has to be ruled out before it is certain. */
export type SolvingStage = {
  /** What rules out the other pairs, in the order to follow. There are none if the pair is certain already. */
  eliminations: Elimination[];
  placing: Deduction;
  /** How the pair is certain once everything else is ruled out. */
  placingRating: Rating;
  level: number;
};

/** Pairs that are ruled out by one use of a technique. */
export type Elimination = {
  technique: Technique;
  deduction: Deduction;
};

/**
 * Finds the pair that is easiest to settle next. Needing several techniques at once is harder than needing the hardest of
 * them alone. Returns null if no pair can be settled without guessing.
 */
export function findEasiestStage(state: SolverState): SolvingStage | null {
  const [placing] = findCertainPlacings(state);
  if (placing !== undefined) {
    return createStage(state, [], placing);
  }
  const eliminations: Elimination[] = [];
  const linksInTurn: ChainLink[] = [];
  let easiest: SolvingStage | null = null;
  for (const level of listLevels()) {
    // A harder technique can never lead to an easier stage.
    if (easiest !== null && easiest.level < level) {
      break;
    }
    eliminations.push(...findEliminationsAtLevel(state, level));
    easiest = chooseEasier(easiest, findStageAtOnce(state, eliminations));
    // Building on another technique costs a level, so this is only worth trying if that would still be easier.
    if (easiest === null || easiest.level > level + 1) {
      easiest = chooseEasier(
        easiest,
        findStageInTurn(state, linksInTurn, level),
      );
    }
  }
  return easiest;
}

/** Finds the next pair to settle. This is the easiest one, unless there is a technique to show instead. */
export function findNextStage(
  state: SolverState,
  showcasedTechnique?: string,
): SolvingStage | null {
  const technique = eliminatingTechniques.find(
    ({ name }) => name === showcasedTechnique,
  );
  if (technique === undefined || findCertainPlacings(state).length > 0) {
    return findEasiestStage(state);
  }
  const eliminations = [...technique.findDeductions(state)].map(
    (deduction) => ({ technique, deduction }),
  );
  return findStageAtOnce(state, eliminations) ?? findEasiestStage(state);
}

/** Finds everything that can be ruled out straight away, with the easiest reasons first. */
export function findEveryElimination(state: SolverState): Elimination[] {
  return listLevels().flatMap((level) => findEliminationsAtLevel(state, level));
}

function listLevels(): number[] {
  return [...new Set(eliminatingTechniques.map(({ level }) => level))];
}

const findEliminationsAtLevel = rememberForEachStateAnd(
  (state, level: number): Elimination[] => {
    const techniques = eliminatingTechniques.filter(
      (technique) => technique.level === level,
    );
    return techniques.flatMap((technique) =>
      [...technique.findDeductions(state)].map((deduction) => ({
        technique,
        deduction,
      })),
    );
  },
);

/** Finds the easiest pair to settle with techniques that each apply straight away. */
function findStageAtOnce(
  state: SolverState,
  eliminations: Elimination[],
): SolvingStage | null {
  return listSubjects(state)
    .map((subject) => findStageForSubject(state, subject, eliminations))
    .reduce(chooseEasierOfTwo, null);
}

function findStageForSubject(
  state: SolverState,
  subject: Subject,
  eliminations: Elimination[],
): SolvingStage | null {
  const usefulEliminations = eliminations
    .map(({ technique, deduction }) => ({
      technique,
      deduction: {
        ...deduction,
        eliminated: findPairsForSubject(deduction.eliminated, subject),
      },
    }))
    .filter(({ deduction }) => deduction.eliminated.length > 0);
  const findPlacing = (chosen: Elimination[]) =>
    findPairForSubject(ruleOut(state, chosen), subject);
  if (findPlacing(usefulEliminations) === null) {
    return null;
  }
  const isEnough = (chosen: Elimination[]) => findPlacing(chosen) !== null;
  // What is left depends on what is given up first, so this tries starting with the hardest and with the easiest.
  const withoutHardest = leaveOutUnneeded(
    [...usefulEliminations].reverse(),
    isEnough,
  ).reverse();
  const withoutEasiest = leaveOutUnneeded(usefulEliminations, isEnough);
  return [withoutHardest, withoutEasiest]
    .map((chosen) => leaveOutUnneededPairs(chosen, isEnough))
    .map((chosen) => createStage(state, chosen, findPlacing(chosen)!))
    .reduce(chooseEasierOfTwo, null);
}

/** Leaves out everything that is not needed, starting from the front of the list. */
function leaveOutUnneeded<Item>(
  items: Item[],
  isEnough: (items: Item[]) => boolean,
): Item[] {
  let neededItems = items;
  for (const item of items) {
    const otherItems = neededItems.filter((otherItem) => otherItem !== item);
    if (isEnough(otherItems)) {
      neededItems = otherItems;
    }
  }
  return neededItems;
}

/** Each pair that a technique rules out has to be explained, so this keeps only those that matter. */
function leaveOutUnneededPairs(
  eliminations: Elimination[],
  isEnough: (eliminations: Elimination[]) => boolean,
): Elimination[] {
  let neededEliminations = eliminations;
  eliminations.forEach(({ technique, deduction }, index) => {
    const replaceWith = (eliminated: PairPlacement[]) =>
      neededEliminations.map((elimination, otherIndex) =>
        otherIndex === index
          ? { technique, deduction: { ...deduction, eliminated } }
          : elimination,
      );
    const neededPairs = leaveOutUnneeded(deduction.eliminated, (eliminated) =>
      isEnough(replaceWith(eliminated)),
    );
    neededEliminations = replaceWith(neededPairs);
  });
  return neededEliminations;
}

/**
 * Finds a pair to settle by applying one technique after another, where the later ones depend on what the earlier ones
 * ruled out. This always applies the easiest technique that it can, so it adds to the links from the levels below.
 */
function findStageInTurn(
  startingState: SolverState,
  links: ChainLink[],
  highestLevel: number,
): SolvingStage | null {
  let state = links.at(-1)?.nextState ?? startingState;
  let placings = findCertainPlacings(state);
  while (placings.length === 0) {
    const link = findFirstLink(state, highestLevel);
    if (link === null) {
      return null;
    }
    links.push(link);
    state = link.nextState;
    placings = findCertainPlacings(state);
  }
  return placings
    .map((placing) => keepLinksForPlacing(startingState, links, placing))
    .filter(({ eliminations }) => eliminations.length <= MOST_STAGES_AT_ONCE)
    .reduce(chooseEasierOfTwo, null);
}

function findFirstLink(
  state: SolverState,
  highestLevel: number,
): ChainLink | null {
  const techniques = eliminatingTechniques.filter(
    ({ level }) => level <= highestLevel,
  );
  for (const technique of techniques) {
    for (const deduction of technique.findDeductions(state)) {
      return createTechniqueLink(state, technique, deduction);
    }
  }
  return null;
}

function keepLinksForPlacing(
  startingState: SolverState,
  links: ChainLink[],
  { subject, placed: [wantedPair] }: Deduction,
): SolvingStage {
  const findEnding = (finalState: SolverState) => {
    const placing = findPairForSubject(finalState, subject!);
    const isSamePair =
      placing !== null && haveSameNumbers(placing.placed[0], wantedPair);
    return isSamePair ? placing : null;
  };
  const needed = leaveOutUnneededLinks({ startingState, links, findEnding });
  const eliminations = needed.links.map(({ technique, deduction }) => ({
    technique: technique!,
    deduction,
  }));
  return createStage(startingState, eliminations, needed.ending);
}

function createStage(
  startingState: SolverState,
  eliminations: Elimination[],
  placing: Deduction,
): SolvingStage {
  const placingRating = ratePlacing(
    ruleOut(startingState, eliminations),
    placing,
  );
  const levels = eliminations.map(({ technique }) => technique.level);
  // Once the other pairs are ruled out, seeing which one is left is only hard if it takes counting.
  if (eliminations.length === 0 || needsCounting(placing.subject!)) {
    levels.push(placingRating.level);
  }
  return {
    eliminations,
    placing,
    placingRating,
    level: combineLevels(levels),
  };
}

function chooseEasier(
  first: SolvingStage | null,
  second: SolvingStage | null,
): SolvingStage | null {
  return second === null ? first : chooseEasierOfTwo(first, second);
}

/** Compares levels first. After that, fewer techniques are better, and then those that are tried first. */
function chooseEasierOfTwo(
  first: SolvingStage | null,
  second: SolvingStage | null,
): SolvingStage | null {
  if (first === null || second === null) {
    return first ?? second;
  }
  const firstMeasures = measureStage(first);
  const secondMeasures = measureStage(second);
  const difference = firstMeasures
    .map((measure, index) => measure - secondMeasures[index])
    .find((measureDifference) => measureDifference !== 0);
  return difference !== undefined && difference > 0 ? second : first;
}

/** Lists what makes a stage hard, with what matters most first. */
function measureStage({ level, eliminations }: SolvingStage): number[] {
  const positions = eliminations.map(({ technique }) =>
    eliminatingTechniques.indexOf(technique),
  );
  const effort = eliminations.reduce(
    (total, { deduction }) => total + countDeductionEffort(deduction),
    0,
  );
  return [level, eliminations.length, Math.max(-1, ...positions), effort];
}

/** Finds one stage of solving a puzzle at a time, and stops early if the next part can only be guessed. */
export function* generateStages(puzzle: Puzzle): Generator<SolvingStage> {
  let state = createInitialState(puzzle);
  while (state.placed.length < countPairs(puzzle)) {
    const stage = findEasiestStage(state);
    if (stage === null) {
      return;
    }
    yield stage;
    state = finishStage(state, stage);
  }
}

/** Lists every stage of solving a puzzle, or returns null if part of it can only be guessed. */
export function findEveryStage(puzzle: Puzzle): SolvingStage[] | null {
  const stages = [...generateStages(puzzle)];
  return stages.length === countPairs(puzzle) ? stages : null;
}

export function finishStage(
  state: SolverState,
  { eliminations, placing }: SolvingStage,
): SolverState {
  return placePairAndUpdateLine(
    ruleOut(state, eliminations),
    placing.placed[0],
  );
}

export function ruleOut(
  state: SolverState,
  eliminations: Elimination[],
): SolverState {
  return eliminateCandidates(
    state,
    eliminations.flatMap(({ deduction }) => deduction.eliminated),
  );
}

/** Lists each different technique that the stages use, including how pairs are certain in the end. */
export function listTechniqueNames(stages: SolvingStage[]): string[] {
  const names = stages.flatMap(({ eliminations, placingRating }) => [
    ...eliminations.map(({ technique }) => technique.name),
    placingRating.name,
  ]);
  return [...new Set(names)];
}

/**
 * Counts the different techniques that the stages use, leaving out those of level 0. A technique that combines others counts
 * as each of them.
 */
export function countTechniques(stages: SolvingStage[]): number {
  const ratings: Rating[] = stages.flatMap(
    ({ eliminations, placingRating }) => [
      ...eliminations.flatMap(
        ({ technique }) => technique.combinedRatings ?? [technique],
      ),
      placingRating,
    ],
  );
  const names = ratings
    .filter(({ level }) => level > 0)
    .map(({ name }) => name);
  return new Set(names).size;
}

/** Counts how much logic there is to hold in mind at once. */
export function countStagesAtOnce({ eliminations }: SolvingStage): number {
  const chainLengths = eliminations.map(({ deduction }) =>
    deduction.contradiction === undefined
      ? 1
      : countStages(deduction.contradiction),
  );
  return Math.max(eliminations.length, ...chainLengths);
}
