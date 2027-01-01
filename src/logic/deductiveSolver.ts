import { findDeadEnd } from "./deadEnd.ts";
import {
  assertValidPuzzle,
  countPairs,
  createSolution,
  haveSameNumbers,
} from "../puzzle/puzzle.ts";
import type {
  LineEntry,
  NumberPair,
  PairPlacement,
  Puzzle,
  Solution,
} from "../puzzle/puzzle.ts";
import {
  createInitialState,
  eliminateCandidates,
  findOptionsForGridNumber,
  findUnsolvedGridNumbers,
  pairsFitLine,
  placePair,
  placePairAndUpdateLine,
} from "./solverState.ts";
import type { SolverState } from "./solverState.ts";
import { findEasiestStage, finishStage } from "./solvingStage.ts";
import type { SolvingStage } from "./solvingStage.ts";
import {
  capitalise,
  describePair,
  describePartner,
  joinWords,
} from "./techniques/technique.ts";
import type { Deduction } from "./techniques/technique.ts";

export const BIFURCATION = "Bifurcation";
export const DEAD_END = "Dead end";

export type SolvingStep = Deduction & {
  techniqueName: string;
  /** How many guesses this step depends on. */
  guessDepth: number;
  /** Every pair in place after this step, including those from earlier steps. */
  placedSoFar: PairPlacement[];
};

export type SolvingResult = {
  solutions: Solution[];
  steps: SolvingStep[];
};

/** Finds every solution, using techniques a person could apply and guessing only when they run out. */
export function solveByDeduction(puzzle: Puzzle): SolvingResult {
  assertValidPuzzle(puzzle);
  const solutionsByLayout = new Map<string, Solution>();
  const steps: SolvingStep[] = [];

  function solveFrom(startingState: SolverState, guessDepth: number): void {
    let state = startingState;
    while (state.placed.length < countPairs(puzzle)) {
      const deadEnd = findDeadEnd(state);
      if (deadEnd !== null) {
        steps.push(createDeadEndStep(state, deadEnd.problem, guessDepth));
        return;
      }
      const stage = findEasiestStage(state);
      if (stage === null) {
        state = tryGuess(state, guessDepth);
      } else {
        steps.push(...listStepsOfStage(state, stage, guessDepth));
        state = finishStage(state, stage);
      }
    }
    // Pairs are only left out along the way if they plainly have no room, so the full line still needs checking.
    if (!pairsFitLine(state, [])) {
      const problem = "these pairs don't all fit in the bottom strip";
      steps.push(createDeadEndStep(state, problem, guessDepth));
      return;
    }
    const solution = createSolution(puzzle, state.placed);
    solutionsByLayout.set(JSON.stringify(solution), solution);
  }

  /** Finds every solution that includes the guess, then returns the state with that guess ruled out. */
  function tryGuess(state: SolverState, guessDepth: number): SolverState {
    const { gridNumber, options } = findGridNumberWithFewestOptions(state);
    const guess = options[0];
    const stateWithGuess = placePairAndUpdateLine(state, guess);
    steps.push({
      techniqueName: BIFURCATION,
      explain: () => [
        "There's no deductive technique we can use here other than to just " +
          "try each pair and see where it leads.",
        `${gridNumber} can pair with ` +
          `${joinWords(
            options.map((option) => describePartner(gridNumber, option)),
            "or",
          )}, so try the first of those.`,
      ],
      guessDepth: guessDepth + 1,
      placed: [guess],
      eliminated: [],
      placedSoFar: stateWithGuess.placed,
    });
    const solutionCountBefore = solutionsByLayout.size;
    solveFrom(stateWithGuess, guessDepth + 1);
    const isGuessWrong = solutionsByLayout.size === solutionCountBefore;
    steps.push({
      techniqueName: BIFURCATION,
      explain: () => [
        isGuessWrong
          ? `So the guess of ${describePair(guess)} was wrong. Go back ` +
            "to before it, and leave that pair out."
          : `That is every solution that uses ${describePair(guess)}. Go ` +
            "back to before that guess and look for others.",
      ],
      guessDepth,
      placed: [],
      eliminated: [guess],
      placedSoFar: state.placed,
    });
    return eliminateCandidates(state, [guess]);
  }

  solveFrom(createInitialState(puzzle), 0);
  return { solutions: [...solutionsByLayout.values()], steps };
}

/** Returns null if the known pairs cannot all be used together. */
export function createStateWithKnownPairs(
  puzzle: Puzzle,
  knownPairs: NumberPair[],
  line: LineEntry[] = puzzle.line,
): SolverState | null {
  let state = createInitialState(puzzle, line);
  for (const pair of knownPairs) {
    const placement = state.candidates.find((candidate) =>
      haveSameNumbers(candidate, pair),
    );
    if (placement === undefined) {
      return null;
    }
    state = placePair(state, placement);
  }
  return pairsFitLine(state, []) ? state : null;
}

function createDeadEndStep(
  state: SolverState,
  problem: string,
  guessDepth: number,
): SolvingStep {
  return {
    techniqueName: DEAD_END,
    explain: () => [
      `${capitalise(problem)}, so there is nothing more to find this way.`,
    ],
    guessDepth,
    placed: [],
    eliminated: [],
    placedSoFar: state.placed,
  };
}

/** Lists what rules pairs out, followed by the pair that this makes certain. */
function listStepsOfStage(
  state: SolverState,
  stage: SolvingStage,
  guessDepth: number,
): SolvingStep[] {
  const eliminationSteps = stage.eliminations.map(
    ({ technique, deduction }) => ({
      ...deduction,
      techniqueName: technique.name,
      guessDepth,
      placedSoFar: state.placed,
    }),
  );
  const placingStep = {
    ...stage.placing,
    techniqueName: stage.placingRating.name,
    guessDepth,
    placedSoFar: finishStage(state, stage).placed,
  };
  return [...eliminationSteps, placingStep];
}

export function needsBifurcation({ steps }: SolvingResult): boolean {
  return steps.some((step) => step.techniqueName === BIFURCATION);
}

export function findGridNumberWithFewestOptions(state: SolverState): {
  gridNumber: number;
  options: PairPlacement[];
} {
  const optionsByGridNumber = findUnsolvedGridNumbers(state).map(
    (gridNumber) => ({
      gridNumber,
      options: findOptionsForGridNumber(state, gridNumber),
    }),
  );
  return optionsByGridNumber.reduce((fewest, current) =>
    current.options.length < fewest.options.length ? current : fewest,
  );
}
