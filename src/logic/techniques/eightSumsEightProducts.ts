import { countPairs } from "../../puzzle/puzzle.ts";
import type { PairPlacement } from "../../puzzle/puzzle.ts";
import { spellOut } from "../lineNeeds.ts";
import {
  findCellsThatMustBeProducts,
  findCellsThatMustBeSums,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import { listGridNumbers } from "./technique.ts";
import type { Deduction, Technique } from "./technique.ts";

export const EIGHT_SUMS_EIGHT_PRODUCTS = "Eight sums and eight products";

/** The grid has eight sums and eight products, so finding all of one kind settles the rest. */
export function createEightSumsEightProducts(level: number): Technique {
  return {
    name: EIGHT_SUMS_EIGHT_PRODUCTS,
    family: EIGHT_SUMS_EIGHT_PRODUCTS,
    level,
    *findDeductions(state) {
      const certainProductCells = [
        ...state.placed.map(({ productCell }) => productCell),
        ...findCellsThatMustBeProducts(state),
      ];
      if (certainProductCells.length === countPairs(state.puzzle)) {
        const eliminated = state.candidates.filter(
          ({ productCell }) => !certainProductCells.includes(productCell),
        );
        yield* ruleOut(state, certainProductCells, "products", eliminated);
      }

      const certainSumCells = [
        ...state.placed.map(({ sumCell }) => sumCell),
        ...findCellsThatMustBeSums(state),
      ];
      if (certainSumCells.length === countPairs(state.puzzle)) {
        const eliminated = state.candidates.filter(
          ({ sumCell }) => !certainSumCells.includes(sumCell),
        );
        yield* ruleOut(state, certainSumCells, "sums", eliminated);
      }
    },
  };
}

function* ruleOut(
  state: SolverState,
  certainCells: number[],
  kind: "sums" | "products",
  eliminated: PairPlacement[],
): Generator<Deduction> {
  if (eliminated.length > 0) {
    yield {
      explain: (pair) => explainSplit(state, certainCells, kind, pair),
      placed: [],
      eliminated,
    };
  }
}

function explainSplit(
  state: SolverState,
  certainCells: number[],
  kind: "sums" | "products",
  { smaller, larger }: PairPlacement,
): string[] {
  const isSums = kind === "sums";
  const pairedCells = certainCells.slice(0, state.placed.length);
  const unpairedCells = certainCells.slice(state.placed.length);
  const calculation = isSums
    ? `${smaller} + ${larger} would make ${smaller + larger} a sum`
    : `${smaller} × ${larger} would make ${smaller * larger} a product`;
  const lines = [
    `${calculation}, but the grid only has ` +
      `${spellOut(certainCells.length)} ${kind}, and they're all known.`,
  ];
  if (pairedCells.length > 0) {
    lines.push(
      `The grid's ${kind} in the pairs so far: ` +
        `${listGridNumbers(state, pairedCells)}.`,
    );
  }
  if (unpairedCells.length > 0) {
    lines.push(
      `The rest: ${listGridNumbers(state, unpairedCells)}, because no ` +
        "partner they have left would give " +
        `a ${isSums ? "product" : "sum"}.`,
    );
  }
  return lines;
}
