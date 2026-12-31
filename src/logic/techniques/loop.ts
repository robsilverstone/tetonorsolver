import type { PairPlacement } from "../../puzzle/puzzle.ts";
import {
  findOptionsForCell,
  findOtherCell,
  pairsFitLine,
  usesCell,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  explainFirstClash,
  isInSizeRange,
  listGridNumbers,
  listPairs,
} from "./technique.ts";
import type { Deduction, Rating, SizeRange, Technique } from "./technique.ts";

/**
 * When grid numbers with two options each link up in a loop, there are only two ways to solve them:
 * one half of the loop's pairs or the other. If one half does not fit the line, it is ruled out.
 */
export function createLoop({
  name,
  level,
  gridNumbers,
}: Rating & { gridNumbers: SizeRange }): Technique {
  return {
    name,
    family: "Loop",
    level,
    *findDeductions(state) {
      for (const loopPairs of findEveryLoop(state)) {
        const firstHalf = loopPairs.filter((_, index) => index % 2 === 0);
        const secondHalf = loopPairs.filter((_, index) => index % 2 === 1);
        // A loop passes one pair for each of its grid numbers.
        if (
          firstHalf.length === secondHalf.length &&
          isInSizeRange(loopPairs.length, gridNumbers)
        ) {
          yield* ruleOutHalf(state, firstHalf, secondHalf);
          yield* ruleOutHalf(state, secondHalf, firstHalf);
        }
      }
    },
  };
}

function* ruleOutHalf(
  state: SolverState,
  pairs: PairPlacement[],
  otherPairs: PairPlacement[],
): Generator<Deduction> {
  if (pairsFitLine(state, pairs)) {
    return;
  }
  yield {
    explain: () => [
      `${listGridNumbers(state, listCells(pairs))} in ` +
        "the grid can only pair with each other, " +
        "in one of two ways.",
      `One way is ${listPairs(state, otherPairs)}.`,
      `The other way is ${listPairs(state, pairs)}.`,
      `That's impossible. ${explainFirstClash(state, pairs)}`,
    ],
    placed: [],
    eliminated: pairs,
  };
}

/** Finds each loop once, although it could be entered at any of its grid numbers. */
function findEveryLoop(state: SolverState): PairPlacement[][] {
  const loops: PairPlacement[][] = [];
  for (const cell of state.unsolvedCells) {
    const isAlreadyInLoop = loops
      .flat()
      .some((loopPair) => usesCell(loopPair, cell));
    const loopPairs = isAlreadyInLoop ? [] : findLoop(state, cell);
    if (loopPairs.length > 0) {
      loops.push(loopPairs);
    }
  }
  return loops;
}

/** Moves from partner to partner and returns the pairs passed, or an empty list if it is not a loop. */
function findLoop(state: SolverState, startingCell: number): PairPlacement[] {
  const loopPairs: PairPlacement[] = [];
  let cell = startingCell;
  do {
    const options = findOptionsForCell(state, cell);
    const nextPair = options.find((option) => option !== loopPairs.at(-1));
    if (options.length !== 2 || nextPair === undefined) {
      return [];
    }
    loopPairs.push(nextPair);
    cell = findOtherCell(nextPair, cell);
  } while (cell !== startingCell);
  return loopPairs;
}

function listCells(pairs: PairPlacement[]): number[] {
  return pairs.flatMap(({ sumCell, productCell }) => [sumCell, productCell]);
}
