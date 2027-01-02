import { QUICK_CELL_COUNT } from "../../puzzle/puzzle.ts";
import type { LineEntry } from "../../puzzle/puzzle.ts";
import { NumberInput } from "./EntryInput.tsx";
import type { NumberPlace } from "../board/board.ts";
import type { Highlights } from "../solving/highlights.ts";
import { findRangeBetweenNeighbours } from "../board/lineDeduction.ts";
import type { Clashes } from "../solving/solutionLayout.ts";

/** A number that does not fit the line yet, but could once more digits are typed. */
export type HalfTypedNumber = {
  lineIndex: number;
  number: number;
};

type LineProps = {
  /** What the player filled in. */
  enteredLine: LineEntry[];
  /** What to show, including anything that solving has added. */
  shownLine: LineEntry[];
  halfTypedNumber: HalfTypedNumber | null;
  highlights: Highlights;
  selectedPlace: NumberPlace | null;
  /** What checking the puzzle found, or null if it has not been checked. */
  clashes: Clashes | null;
  isReadOnly: boolean;
  /** The places that belong to the puzzle itself, and not to the player's answer. */
  puzzleIndexes: number[];
  /** The places that can't be changed, because the site made the puzzle. */
  lockedIndexes: number[];
  /** The places that hold the puzzle's own numbers and are already used in the grid. */
  crossedOutIndexes: number[];
  onType: (lineIndex: number, value: number) => void;
  onDelete: (lineIndex: number, value: number | null) => void;
  onSelect: (lineIndex: number) => void;
  onLeave: () => void;
};

export function Line(props: LineProps) {
  const {
    enteredLine,
    shownLine,
    halfTypedNumber,
    highlights,
    selectedPlace,
    clashes,
    isReadOnly,
    puzzleIndexes,
    lockedIndexes,
    crossedOutIndexes,
    onType,
    onDelete,
    onSelect,
    onLeave,
  } = props;
  const isQuick = shownLine.length === QUICK_CELL_COUNT;
  return (
    <section class={`line ${isQuick ? "quick" : ""}`} aria-label="Bottom strip">
      {shownLine.map((entry, lineIndex) => {
        const isHalfTyped = halfTypedNumber?.lineIndex === lineIndex;
        const puzzleClass = puzzleIndexes.includes(lineIndex)
          ? "puzzle-number"
          : "";
        const highlightClass = highlights.lineIndexes.includes(lineIndex)
          ? "highlight-pair"
          : "";
        const selectedClass =
          selectedPlace !== null &&
          "lineIndex" in selectedPlace &&
          selectedPlace.lineIndex === lineIndex
            ? "selected"
            : "";
        const wrongClass = clashes?.lineIndexes.includes(lineIndex)
          ? "wrong"
          : "";
        return (
          <div key={lineIndex} class="line-place">
            <NumberInput
              value={isHalfTyped ? halfTypedNumber.number : entry}
              range={findRangeBetweenNeighbours(enteredLine, lineIndex)}
              label={`Bottom strip number ${lineIndex + 1}`}
              className={
                `line-number ${puzzleClass} ${highlightClass} ` +
                `${selectedClass} ${wrongClass}`
              }
              isReadOnly={isReadOnly || lockedIndexes.includes(lineIndex)}
              onType={(value) => onType(lineIndex, value)}
              onDelete={(value) => onDelete(lineIndex, value)}
              onSelect={() => onSelect(lineIndex)}
              onLeave={onLeave}
            />
            {crossedOutIndexes.includes(lineIndex) && <CrossingOut />}
          </div>
        );
      })}
    </section>
  );
}

/** A line from the bottom left corner to the top right, over whatever it is inside. */
export function CrossingOut() {
  return (
    <svg class="crossing-out" aria-hidden="true">
      <line x1="0" y1="100%" x2="100%" y2="0" />
    </svg>
  );
}
