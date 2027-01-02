import { findDeadEndFor, findEveryDeadEnd } from "../deadEnd.ts";
import type { DeadEnd } from "../deadEnd.ts";
import { describeRequiredPair } from "../lineNeeds.ts";
import {
  findDifferentPairs,
  haveSameNumbers,
  includesPair,
} from "../../puzzle/puzzle.ts";
import type { NumberPair, PairPlacement } from "../../puzzle/puzzle.ts";
import {
  eliminateCandidates,
  findOptionsForGridNumber,
  findUnsolvedGridNumbers,
  placePairAndUpdateLine,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { findPairForSubject, listSubjects, needsCounting } from "./placing.ts";
import {
  describeCopy,
  describeExactPartners,
  describePartner,
  describeRuledOut,
  explainWithLostPairs,
  findLostPairs,
  findPartnerNumber,
  groupByReason,
  isInSizeRange,
  joinWords,
  listPairs,
} from "./technique.ts";
import type {
  Deduction,
  Rating,
  SizeRange,
  Subject,
  Technique,
} from "./technique.ts";

/** One step of a chain: what follows from a state, and the state that it leads to. */
export type ChainLink = {
  state: SolverState;
  deduction: Deduction;
  /** The technique that rules pairs out, or null if the link places a pair instead. */
  technique: Technique | null;
  nextState: SolverState;
};

/** What goes wrong if a pair is used. */
export type Contradiction = {
  supposedPair: PairPlacement;
  stateBefore: SolverState;
  links: ChainLink[];
  /** The state after every link. */
  finalState: SolverState;
  ending: DeadEnd | CaseSplit;
};

/** A grid number with a few partners left, each of which goes wrong too. */
type CaseSplit = {
  gridNumber: number;
  cases: Contradiction[];
};

/** A person can only keep a few possibilities in mind at once. */
const MAXIMUM_CASES = 3;

/** What a chain may use between supposing a pair and finding what goes wrong. */
type ChainOptions = {
  forcedPairs: SizeRange;
  /** Whether it has to count what several blanks need. */
  countsBlanks: boolean;
  /** A technique that it has to apply once along the way, if there is one. */
  helper: Technique | null;
};

/** Creates a technique that supposes a pair and shows that something goes wrong. */
export function createChain({
  name,
  level,
  ...options
}: Rating & ChainOptions): Technique {
  return createSupposition({ name, level }, (state, supposedPair) => {
    const contradiction = findContradiction(state, supposedPair, options);
    return contradiction !== null && usesEveryOption(contradiction, options)
      ? contradiction
      : null;
  });
}

/** Creates a technique that supposes a pair, and then tries every partner of one more grid number. */
export function createSeparateCases(level: number): Technique {
  return createSupposition(
    { name: "Separate cases", level },
    // There is no point in trying each partner if the pair goes wrong whichever one it is.
    (state, supposedPair) =>
      findContradiction(state, supposedPair) === null
        ? findContradictionByCases(state, supposedPair)
        : null,
  );
}

const SUPPOSITION = "Supposition";

function createSupposition(
  rating: Rating,
  findProblem: (
    state: SolverState,
    supposedPair: PairPlacement,
  ) => Contradiction | null,
): Technique {
  return {
    ...rating,
    family: SUPPOSITION,
    *findDeductions(state, pairsThatMatter = state.candidates) {
      const supposedPairs = findDifferentPairs(state.candidates).filter(
        (pair) => includesPair(pairsThatMatter, pair),
      );
      for (const supposedPair of supposedPairs) {
        const contradiction = findProblem(state, supposedPair);
        if (contradiction !== null) {
          const sum = supposedPair.smaller + supposedPair.larger;
          yield {
            explain: () => explainContradiction(contradiction, sum),
            placed: [],
            eliminated: [supposedPair],
            contradiction,
          };
        }
      }
    },
  };
}

/** An easier technique covers anything that does not need all of this. */
function usesEveryOption(
  { links, ending }: Contradiction,
  { forcedPairs, countsBlanks, helper }: ChainOptions,
): boolean {
  const forcedLinks = links.filter(({ technique }) => technique === null);
  const subjects = forcedLinks.map(({ deduction }) => deduction.subject!);
  if ("subject" in ending) {
    subjects.push(ending.subject);
  }
  const usesHelper = forcedLinks.length < links.length;
  return (
    isInSizeRange(forcedLinks.length, forcedPairs) &&
    usesHelper === (helper !== null) &&
    subjects.some(needsCounting) === countsBlanks
  );
}

/** Allows any chain that uses no other technique, however long it is. */
const everyChain: ChainOptions = {
  forcedPairs: { fewest: 0, most: Infinity },
  countsBlanks: true,
  helper: null,
};

/** A pair that is supposed, and what a chain may use to show that it goes wrong. */
type Supposition = {
  supposedPair: PairPlacement;
  stateBefore: SolverState;
  /** The state once the supposed pair is placed. */
  startingState: SolverState;
  options: ChainOptions;
};

/** The links followed so far, and the state that they lead to. */
type Chain = {
  state: SolverState;
  links: ChainLink[];
};

/**
 * Supposes that a pair is used and follows what has to happen, until something goes wrong. If several things do, this
 * picks the one that is easiest to follow. Returns null if nothing goes wrong, or if something goes wrong sooner than the
 * options ask for, because an easier technique covers that.
 */
export function findContradiction(
  stateBefore: SolverState,
  supposedPair: PairPlacement,
  options: ChainOptions = everyChain,
): Contradiction | null {
  const startingState = supposePair(stateBefore, supposedPair);
  const supposition = { supposedPair, stateBefore, startingState, options };
  const fewestLinks = countFewestLinks(options);
  let easiest: Contradiction | null = null;
  for (const chain of followLinks(startingState, [], options)) {
    for (const contradiction of generateContradictions(supposition, chain)) {
      if (contradiction.links.length < fewestLinks) {
        return null;
      }
      easiest = chooseEasier(easiest, contradiction);
    }
  }
  if (easiest === null) {
    return null;
  }
  // Following every forced pair at once is quick, but forced pairs that clash can hide a shorter chain.
  const shortest =
    findShorterContradiction(supposition, easiest.links.length) ?? easiest;
  return shortest.links.length < fewestLinks ? null : shortest;
}

/** Finds everything that has gone wrong by the end of a chain, with only the links that each one needs. */
function* generateContradictions(
  { supposedPair, stateBefore, startingState, options }: Supposition,
  { state, links }: Chain,
): Generator<Contradiction> {
  for (const { subject } of findEveryDeadEndOnce(state)) {
    if (options.countsBlanks || !needsCounting(subject)) {
      const neededLinks = leaveOutUnneededLinks({
        startingState,
        links,
        findEnding: (finalState) => findDeadEndFor(finalState, subject),
      });
      yield { supposedPair, stateBefore, ...neededLinks };
    }
  }
}

/**
 * Looks for a chain with fewer links than this. It tries every chain of one link, then every chain of two, and so on, so
 * nothing shorter can be missed.
 */
function findShorterContradiction(
  supposition: Supposition,
  linkCount: number,
): Contradiction | null {
  let chains: Chain[] = [{ state: supposition.startingState, links: [] }];
  for (let length = 1; length < linkCount; length++) {
    chains = leaveOutRepeatedChains(
      chains.flatMap((chain) => extendChain(chain, supposition.options)),
    );
    const easiest = chains
      .flatMap((chain) => [...generateContradictions(supposition, chain)])
      .reduce<Contradiction | null>(chooseEasier, null);
    if (easiest !== null) {
      return easiest;
    }
  }
  return null;
}

/** Lists each way to add one link to a chain. */
function extendChain(
  { state, links }: Chain,
  { countsBlanks, helper }: ChainOptions,
): Chain[] {
  const canUseHelper =
    helper !== null && links.every(({ technique }) => technique === null);
  const nextLinks = [
    ...(countsBlanks
      ? listForcedLinksWithCounting(state)
      : listForcedLinks(state)),
    ...(canUseHelper ? listTechniqueLinks(state, helper) : []),
  ];
  return nextLinks.map((link) => ({
    state: link.nextState,
    links: [...links, link],
  }));
}

/** The same links in a different order lead to the same place, so this keeps one of each. */
function leaveOutRepeatedChains(chains: Chain[]): Chain[] {
  const differentChains = new Map<string, Chain>();
  for (const chain of chains) {
    const key = chain.links.map(describeLink).sort().join();
    if (!differentChains.has(key)) {
      differentChains.set(key, chain);
    }
  }
  return [...differentChains.values()];
}

function describeLink({ technique, deduction }: ChainLink): string {
  const pairs = technique === null ? deduction.placed : deduction.eliminated;
  const names = pairs.map(({ smaller, larger }) => `${smaller} and ${larger}`);
  return [technique === null ? "place" : "rule out", ...names.sort()].join(" ");
}

function countFewestLinks({ forcedPairs, helper }: ChainOptions): number {
  return forcedPairs.fewest + (helper === null ? 0 : 1);
}

/** Follows forced pairs round by round, and applies the helper at every point where it could be used. */
function* followLinks(
  state: SolverState,
  links: ChainLink[],
  { forcedPairs, countsBlanks, helper }: ChainOptions,
): Generator<Chain> {
  yield { state, links };
  for (const link of helper === null ? [] : listTechniqueLinks(state, helper)) {
    yield* followLinks(link.nextState, [...links, link], {
      forcedPairs,
      countsBlanks,
      helper: null,
    });
  }
  const newLinks = countsBlanks
    ? placeForcedPairsWithCounting(state)
    : placeForcedPairs(state);
  if (newLinks.length === 0 || forcedPairs.most === 0) {
    return;
  }
  // Each round places at least one pair, so one round fewer is allowed after it.
  yield* followLinks(newLinks.at(-1)!.nextState, [...links, ...newLinks], {
    forcedPairs: { ...forcedPairs, most: forcedPairs.most - 1 },
    countsBlanks,
    helper,
  });
}

/** Supposes that a pair is used, and then tries every partner of one more grid number. */
function findContradictionByCases(
  stateBefore: SolverState,
  supposedPair: PairPlacement,
): Contradiction | null {
  const startingState = supposePair(stateBefore, supposedPair);
  const { state, links } = [...followLinks(startingState, [], everyChain)].at(
    -1,
  )!;
  let easiest: Contradiction | null = null;
  for (const gridNumber of findUnsolvedGridNumbers(state)) {
    const findEnding = (finalState: SolverState) =>
      findCaseSplit(finalState, gridNumber);
    if (findEnding(state) !== null) {
      const neededLinks = leaveOutUnneededLinks({
        startingState,
        links,
        findEnding,
      });
      const contradiction = { supposedPair, stateBefore, ...neededLinks };
      easiest = chooseEasier(easiest, contradiction);
    }
  }
  return easiest;
}

function findCaseSplit(
  state: SolverState,
  gridNumber: number,
): CaseSplit | null {
  const options = findOptionsForGridNumber(state, gridNumber);
  if (options.length === 0 || options.length > MAXIMUM_CASES) {
    return null;
  }
  const cases = options
    .map((option) => findContradiction(state, option, everyChain))
    .filter((result) => result !== null);
  return cases.length === options.length ? { gridNumber, cases } : null;
}

/** Prefers a shorter chain, and then one with less to keep track of. */
function chooseEasier(
  first: Contradiction | null,
  second: Contradiction,
): Contradiction {
  if (first === null) {
    return second;
  }
  const isSecondEasier =
    second.links.length === first.links.length
      ? countEffort(second) < countEffort(first)
      : second.links.length < first.links.length;
  return isSecondEasier ? second : first;
}

/** Counting numbers for several blanks at once is much harder than following one grid number. */
const EFFORT_OF_COUNTING = 4;

/** Spotting a technique means comparing several grid numbers at once, which is much harder too. */
const EFFORT_OF_TECHNIQUE = 4;

/** Compares how much there is to follow when a technique rules pairs out. */
export function countDeductionEffort(deduction: Deduction): number {
  return deduction.contradiction === undefined
    ? countTechniqueEffort(deduction)
    : countEffort(deduction.contradiction);
}

function countTechniqueEffort({ eliminated }: Deduction): number {
  return EFFORT_OF_TECHNIQUE + eliminated.length;
}

/** Compares how much there is to follow, by counting each thing that happens and each pair that it rules out. */
function countEffort({
  stateBefore,
  links,
  finalState,
  ending,
}: Contradiction): number {
  const countSubject = (state: SolverState, subject: Subject): number => {
    const effort = needsCounting(subject) ? EFFORT_OF_COUNTING : 1;
    return (
      effort + findLostPairs(state, subject, stateBefore.candidates).length
    );
  };
  const linkEfforts = links.map(({ state, deduction, technique }) =>
    technique === null
      ? countSubject(state, deduction.subject!)
      : countTechniqueEffort(deduction),
  );
  const endingEfforts =
    "cases" in ending
      ? [
          countSubject(finalState, { gridNumber: ending.gridNumber }),
          ...ending.cases.map(countEffort),
        ]
      : [countSubject(finalState, ending.subject)];
  return [...linkEfforts, ...endingEfforts].reduce(
    (total, effort) => total + effort,
    0,
  );
}

/** Counts how many things follow from the supposed pair, up to what goes wrong. */
export function countStages({ links, ending }: Contradiction): number {
  const stagesAfterSplit =
    "cases" in ending ? Math.max(...ending.cases.map(countStages)) : 0;
  return links.length + 1 + stagesAfterSplit;
}

/** Places every pair that is forced so far, before looking at what follows from them. */
const placeForcedPairs = rememberForEachState((state) =>
  placePairsForSubjects(
    state,
    listSubjects(state).filter((subject) => !needsCounting(subject)),
  ),
);

const placeForcedPairsWithCounting = rememberForEachState((state) =>
  placePairsForSubjects(state, listSubjects(state)),
);

/** Lists each pair that is forced so far, as a separate link from the same state. */
const listForcedLinks = rememberForEachState((state) =>
  followEachSubject(
    state,
    listSubjects(state).filter((subject) => !needsCounting(subject)),
  ),
);

const listForcedLinksWithCounting = rememberForEachState((state) =>
  followEachSubject(state, listSubjects(state)),
);

function followEachSubject(
  state: SolverState,
  subjects: Subject[],
): ChainLink[] {
  return subjects
    .map((subject) => followSubject(state, subject))
    .filter((link) => link !== null);
}

function placePairsForSubjects(
  startingState: SolverState,
  subjects: Subject[],
): ChainLink[] {
  const settledSubjects = subjects.filter(
    (subject) => findPairForSubject(startingState, subject) !== null,
  );
  const links: ChainLink[] = [];
  let state = startingState;
  for (const subject of settledSubjects) {
    const link = followSubject(state, subject);
    if (link !== null) {
      links.push(link);
      state = link.nextState;
    }
  }
  return links;
}

/** Places the pair that the subject has to use, or returns null if it has a choice or needs nothing more. */
function followSubject(state: SolverState, subject: Subject): ChainLink | null {
  const deduction = findPairForSubject(state, subject);
  if (deduction === null) {
    return null;
  }
  const [forcedPair] = deduction.placed;
  return {
    state,
    deduction,
    technique: null,
    nextState: findStateAfterPlacing(state, forcedPair),
  };
}

export function createTechniqueLink(
  state: SolverState,
  technique: Technique,
  deduction: Deduction,
): ChainLink {
  return {
    state,
    deduction,
    technique,
    nextState: eliminateCandidates(state, deduction.eliminated),
  };
}

/** Links to follow from a state, and how to recognise what they lead to. */
type LinksToEnding<Ending> = {
  startingState: SolverState;
  links: ChainLink[];
  findEnding: (finalState: SolverState) => Ending | null;
};

/** The links that an ending depends on, and the state after them. */
type NeededLinks<Ending> = {
  links: ChainLink[];
  finalState: SolverState;
  ending: Ending;
};

/** Keeps only the links that the ending depends on, and only the pairs that matter from each technique. */
export function leaveOutUnneededLinks<Ending>(
  linksToEnding: LinksToEnding<Ending>,
): NeededLinks<Ending> {
  let needed = repeatLinks(linksToEnding)!;
  const keepIfEnough = (links: ChainLink[]) => {
    needed = repeatLinks({ ...linksToEnding, links }) ?? needed;
  };
  for (let index = linksToEnding.links.length - 1; index >= 0; index--) {
    keepIfEnough(needed.links.filter((_, otherIndex) => otherIndex !== index));
  }
  for (let index = needed.links.length - 1; index >= 0; index--) {
    for (const pair of needed.links[index].deduction.eliminated) {
      const shorterLink = leaveOutPair(needed.links[index], pair);
      const isStillUseful = shorterLink.deduction.eliminated.length > 0;
      if (isStillUseful) {
        keepIfEnough(replaceLink(needed.links, index, shorterLink));
      }
    }
  }
  return needed;
}

function replaceLink(
  links: ChainLink[],
  index: number,
  newLink: ChainLink,
): ChainLink[] {
  return links.map((link, otherIndex) =>
    otherIndex === index ? newLink : link,
  );
}

function leaveOutPair(link: ChainLink, pair: NumberPair): ChainLink {
  const eliminated = link.deduction.eliminated.filter(
    (otherPair) => !haveSameNumbers(otherPair, pair),
  );
  return { ...link, deduction: { ...link.deduction, eliminated } };
}

/** Follows the links again, or returns null if they no longer lead to the ending. */
function repeatLinks<Ending>({
  startingState,
  links,
  findEnding,
}: LinksToEnding<Ending>): NeededLinks<Ending> | null {
  let state = startingState;
  const repeatedLinks: ChainLink[] = [];
  for (const link of links) {
    const repeatedLink = repeatLink(state, link);
    if (repeatedLink === null) {
      return null;
    }
    repeatedLinks.push(repeatedLink);
    state = repeatedLink.nextState;
  }
  const ending = findEnding(state);
  return ending && { links: repeatedLinks, finalState: state, ending };
}

/** Follows a link from another state, or returns null if it no longer has the same result. */
function repeatLink(
  state: SolverState,
  { technique, deduction }: ChainLink,
): ChainLink | null {
  return technique === null
    ? repeatForcedPair(state, deduction)
    : repeatTechnique(state, technique, deduction.eliminated);
}

function repeatForcedPair(
  state: SolverState,
  { subject, placed }: Deduction,
): ChainLink | null {
  const link = followSubject(state, subject!);
  const hasSameResult =
    link !== null && haveSameNumbers(link.deduction.placed[0], placed[0]);
  return hasSameResult ? link : null;
}

/** Rules out only the pairs that are wanted, even if the technique finds more. */
function repeatTechnique(
  state: SolverState,
  technique: Technique,
  wantedPairs: PairPlacement[],
): ChainLink | null {
  const deductions =
    technique.family === SUPPOSITION
      ? technique.findDeductions(state, wantedPairs)
      : listTechniqueLinks(state, technique).map(({ deduction }) => deduction);
  for (const deduction of deductions) {
    const rulesOutEveryPair = wantedPairs.every((pair) =>
      includesPair(deduction.eliminated, pair),
    );
    if (rulesOutEveryPair) {
      const eliminated = findDifferentPairs(wantedPairs);
      return createTechniqueLink(state, technique, {
        ...deduction,
        eliminated,
      });
    }
  }
  return null;
}

/** Lists each thing that follows from a supposition, which is described from the side of the grid number. */
export function explainContradiction(
  contradiction: Contradiction,
  gridNumber: number,
): string[] {
  const { supposedPair, stateBefore } = contradiction;
  return [
    `Suppose ${describeCopy(stateBefore, gridNumber)} did pair with ` +
      `${describePartner(gridNumber, supposedPair)}.`,
    ...explainConsequences(contradiction, stateBefore.candidates, "Then"),
  ];
}

function explainConsequences(
  { links, finalState, ending }: Contradiction,
  pairsBefore: PairPlacement[],
  firstWords: string,
): string[] {
  const linkStatements = links.flatMap((link) =>
    link.technique === null
      ? [explainForcedPair(link, pairsBefore)]
      : explainPairsRuledOut(link),
  );
  const addFirstWords = (statement: string, index: number) =>
    `${index === 0 ? firstWords : "Then"} ${statement}`;
  if (!("cases" in ending)) {
    const problem = explainWithLostPairs(
      ending.problem,
      finalState,
      ending.subject,
      pairsBefore,
    );
    return [...linkStatements, problem].map(addFirstWords);
  }
  const { gridNumber, cases } = ending;
  const partners = joinWords(
    cases.map(({ supposedPair }) => describePartner(gridNumber, supposedPair)),
    "or",
  );
  const split =
    `${describeCopy(finalState, gridNumber)} can only pair with ` +
    `${partners}`;
  const splitStatement = explainWithLostPairs(
    split,
    finalState,
    { gridNumber },
    pairsBefore,
  );
  return [
    ...[...linkStatements, splitStatement].map(addFirstWords),
    ...cases.flatMap((possibility) => {
      const partner = findPartnerNumber(gridNumber, possibility.supposedPair);
      return explainConsequences(
        possibility,
        pairsBefore,
        `If it's ${partner}, then`,
      );
    }),
  ];
}

function explainForcedPair(
  { state, deduction }: ChainLink,
  pairsBefore: PairPlacement[],
): string {
  const [forcedPair] = deduction.placed;
  const subject = deduction.subject!;
  const consequence =
    "gridNumber" in subject
      ? describeForcedPartner(state, subject.gridNumber, forcedPair)
      : describeRequiredPair(subject, listPairs(state, [forcedPair]));
  return explainWithLostPairs(consequence, state, subject, pairsBefore);
}

function describeForcedPartner(
  state: SolverState,
  gridNumber: number,
  forcedPair: PairPlacement,
): string {
  const options = findOptionsForGridNumber(state, gridNumber);
  if (options.length === 1) {
    return (
      `${describeCopy(state, gridNumber)} has to pair with ` +
      `${describePartner(gridNumber, forcedPair)}`
    );
  }
  return describeExactPartners(state, gridNumber, options);
}

function explainPairsRuledOut({
  state,
  deduction: { eliminated, explain },
}: Pick<ChainLink, "state" | "deduction">): string[] {
  return groupByReason(eliminated, (pair) => explain(pair)).map(
    ({ reason, items }) =>
      `${describeRuledOut(state.placed, items)}. ${reason.join(" ")}`,
  );
}

/**
 * Chains of different lengths begin with the same steps. States never change, so the result for each
 * one can be remembered instead of being worked out again for every chain that passes through it.
 */
function rememberForEachState<Result>(
  findResult: (state: SolverState) => Result,
): (state: SolverState) => Result {
  const rememberedResults = new WeakMap<SolverState, { result: Result }>();
  return (state) => {
    const remembered = rememberedResults.get(state);
    if (remembered !== undefined) {
      return remembered.result;
    }
    const result = findResult(state);
    rememberedResults.set(state, { result });
    return result;
  };
}

/** Remembers a result for each state together with something else, such as a technique. */
export function rememberForEachStateAnd<Key, Result>(
  findResult: (state: SolverState, key: Key) => Result,
): (state: SolverState, key: Key) => Result {
  const findRememberedResults = rememberForEachState(
    () => new Map<Key, Result>(),
  );
  return (state, key) => {
    const results = findRememberedResults(state);
    if (!results.has(key)) {
      results.set(key, findResult(state, key));
    }
    return results.get(key)!;
  };
}

const findStateAfterPlacing = rememberForEachStateAnd(placePairAndUpdateLine);

/** Lists each way to apply a technique to a state. */
const listTechniqueLinks = rememberForEachStateAnd(
  (state, technique: Technique): ChainLink[] =>
    [...technique.findDeductions(state)].map((deduction) =>
      createTechniqueLink(state, technique, deduction),
    ),
);

function supposePair(
  state: SolverState,
  supposedPair: PairPlacement,
): SolverState {
  const pair = state.candidates.find((candidate) =>
    haveSameNumbers(candidate, supposedPair),
  )!;
  return findStateAfterPlacing(state, pair);
}

const findEveryDeadEndOnce = rememberForEachState(findEveryDeadEnd);
