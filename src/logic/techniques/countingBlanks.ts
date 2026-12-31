import { findBlankGroups, spellOut } from "../lineNeeds.ts";
import type { BlankGroup } from "../lineNeeds.ts";
import { listPairNumbers } from "../../puzzle/puzzle.ts";
import type { PairPlacement } from "../../puzzle/puzzle.ts";
import {
  findCellsThatMustBeProducts,
  findCellsThatMustBeSums,
  findOptionsForCell,
  usesCell,
} from "../solverState.ts";
import type { SolverState } from "../solverState.ts";
import {
  capitalise,
  isInSizeRange,
  joinWords,
  listGridNumbers,
} from "./technique.ts";
import type { Deduction, Rating, SizeRange, Technique } from "./technique.ts";

/**
 * Neighbouring blanks only have room for so many numbers. When the other grid numbers are sure to use
 * some of that room, a pair that needs more than is left can be ruled out.
 */
export function createCountingBlanks({
  name,
  level,
  otherNumbers,
}: Rating & { otherNumbers: SizeRange }): Technique {
  return {
    name,
    family: "Counting blanks",
    level,
    *findDeductions(state) {
      const sumCells = findCellsThatMustBeSums(state);
      const productCells = findCellsThatMustBeProducts(state);
      for (const blankGroup of findBlankGroups(state)) {
        for (const cells of [sumCells, productCells]) {
          yield* ruleOutPairsWithoutSpace(
            state,
            blankGroup,
            cells,
            otherNumbers,
          );
        }
      }
    },
  };
}

/** A cell, and the fewest numbers that it must put in the blanks. */
type CellNeed = {
  cell: number;
  spacesNeeded: number;
};

/**
 * The cells must be all sums or all products. Two sums are never in the same pair, and neither are two
 * products, so the spaces they need can be added up.
 */
function* ruleOutPairsWithoutSpace(
  state: SolverState,
  blankGroup: BlankGroup,
  cells: number[],
  otherNumbers: SizeRange,
): Generator<Deduction> {
  const cellNeeds = cells.map((cell) => ({
    cell,
    spacesNeeded: countFewestSpacesUsed(state, blankGroup, cell),
  }));
  const eliminated = state.candidates.filter((candidate) => {
    const otherCellNeeds = findOtherCellNeeds(cellNeeds, candidate);
    return (
      isInSizeRange(otherCellNeeds.length, otherNumbers) &&
      countSpacesUsed(blankGroup, candidate) + addUpSpaces(otherCellNeeds) >
        blankGroup.spacesLeft
    );
  });

  if (eliminated.length === 0) {
    return;
  }
  yield {
    explain: (pair) =>
      explainLackOfSpace(
        state,
        blankGroup,
        findOtherCellNeeds(cellNeeds, pair),
        pair,
      ),
    placed: [],
    eliminated,
  };
}

function findOtherCellNeeds(
  cellNeeds: CellNeed[],
  pair: PairPlacement,
): CellNeed[] {
  return cellNeeds.filter(
    ({ cell, spacesNeeded }) => spacesNeeded > 0 && !usesCell(pair, cell),
  );
}

function addUpSpaces(cellNeeds: CellNeed[]): number {
  return cellNeeds.reduce((total, { spacesNeeded }) => total + spacesNeeded, 0);
}

function explainLackOfSpace(
  state: SolverState,
  blankGroup: BlankGroup,
  otherCellNeeds: CellNeed[],
  pair: PairPlacement,
): string[] {
  const { description, spacesLeft } = blankGroup;
  const pairNumbers = listPairNumbers([pair]).filter((number) =>
    blankGroup.isOnlyPlaceFor(number),
  );
  const spacesLeftInWords =
    spacesLeft === 1
      ? "one more number"
      : `${spellOut(spacesLeft)} more numbers`;
  const spacesRemaining = spacesLeft - addUpSpaces(otherCellNeeds);
  return [
    `${capitalise(description)} ` +
      `${blankGroup.blankCount === 1 ? "has" : "have"} room for ` +
      `${spacesLeftInWords}.`,
    ...describeCellNeeds(state, otherCellNeeds),
    describeSpaceLeft(spacesRemaining, pairNumbers),
  ];
}

/** Says which grid numbers are sure to use the space, whichever partners they end up with. */
function describeCellNeeds(
  state: SolverState,
  cellNeeds: CellNeed[],
): string[] {
  const describeCellsNeeding = (spacesNeeded: number, numbers: string) => {
    const cells = cellNeeds
      .filter((need) => need.spacesNeeded === spacesNeeded)
      .map(({ cell }) => cell);
    if (cells.length === 0) {
      return [];
    }
    return cells.length === 1
      ? [
          `Whatever ${listGridNumbers(state, cells)} in the grid pairs ` +
            `with, it will put ${numbers} there.`,
        ]
      : [
          `Whatever ${listGridNumbers(state, cells)} in the grid pair ` +
            `with, they will each put ${numbers} there.`,
        ];
  };
  return [
    ...describeCellsNeeding(1, "a number"),
    ...describeCellsNeeding(2, "two numbers"),
  ];
}

function describeSpaceLeft(
  spacesRemaining: number,
  pairNumbers: number[],
): string {
  if (spacesRemaining < 0) {
    return "That's already more than there's room for.";
  }
  if (spacesRemaining === 0) {
    return (
      "That leaves no room for " +
      `${joinWords(pairNumbers.map(String), "or")}.`
    );
  }
  const numbersThatClash = joinWords(pairNumbers.map(String), "and");
  return (
    `That only leaves room for ${spellOut(spacesRemaining)}, so ` +
    `${numbersThatClash} can't both fit.`
  );
}

/** Finds the fewest numbers that this cell must put in the blanks. */
function countFewestSpacesUsed(
  state: SolverState,
  blankGroup: BlankGroup,
  cell: number,
): number {
  const spacesUsedByOptions = findOptionsForCell(state, cell).map((option) =>
    countSpacesUsed(blankGroup, option),
  );
  return Math.min(...spacesUsedByOptions);
}

function countSpacesUsed(blankGroup: BlankGroup, pair: PairPlacement): number {
  return listPairNumbers([pair]).filter((number) =>
    blankGroup.isOnlyPlaceFor(number),
  ).length;
}
