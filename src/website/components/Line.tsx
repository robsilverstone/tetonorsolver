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
    onType,
    onDelete,
    onSelect,
    onLeave,
  } = props;
  return (
    <section class="line" aria-label="Bottom strip">
      {shownLine.map((entry, lineIndex) => {
        const isHalfTyped = halfTypedNumber?.lineIndex === lineIndex;
        const addedClass =
          enteredLine[lineIndex] === null && !isHalfTyped ? "added" : "";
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
          <NumberInput
            key={lineIndex}
            value={isHalfTyped ? halfTypedNumber.number : entry}
            range={findRangeBetweenNeighbours(enteredLine, lineIndex)}
            label={`Bottom strip number ${lineIndex + 1}`}
            className={
              `line-number ${addedClass} ${highlightClass} ` +
              `${selectedClass} ${wrongClass}`
            }
            isReadOnly={isReadOnly}
            onType={(value) => onType(lineIndex, value)}
            onDelete={(value) => onDelete(lineIndex, value)}
            onSelect={() => onSelect(lineIndex)}
            onLeave={onLeave}
          />
        );
      })}
    </section>
  );
}
