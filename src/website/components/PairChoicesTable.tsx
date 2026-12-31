import { includesPair } from "../../puzzle/puzzle.ts";
import type { NumberPair } from "../../puzzle/puzzle.ts";
import type { Operation } from "../board/board.ts";
import type { Highlights } from "../solving/highlights.ts";
import { OperationSymbol } from "./OperationSymbol.tsx";
import type {
  ChoiceState,
  PairChoice,
  PairChoiceRow,
} from "../board/pairChoices.ts";

type PairChoicesTableProps = {
  rows: PairChoiceRow[];
  highlights: Highlights;
  onTap: (cellIndex: number, pair: NumberPair, state: ChoiceState) => void;
};

export function PairChoicesTable({
  rows,
  highlights,
  onTap,
}: PairChoicesTableProps) {
  return (
    <table class="pair-choices" aria-label="Possible pairs">
      <tbody>
        {rows.map(({ cellIndex, gridNumber, choices }) => (
          <tr key={cellIndex}>
            <th scope="row">{gridNumber}</th>
            <td>
              <div class="choices">
                {choices.map((choice) => (
                  <ChoiceButton
                    key={`${choice.pair.smaller} ${choice.pair.larger}`}
                    choice={choice}
                    highlightClass={findHighlightClass(
                      choice,
                      cellIndex,
                      highlights,
                    )}
                    onTap={() => onTap(cellIndex, choice.pair, choice.state)}
                  />
                ))}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function findHighlightClass(
  { pair, state }: PairChoice,
  cellIndex: number,
  highlights: Highlights,
): string {
  const isOnHighlightedCell = highlights.cellIndexes.includes(cellIndex);
  if (
    state !== "disabled" &&
    isOnHighlightedCell &&
    includesPair(highlights.pairs, pair)
  ) {
    return "highlight-pair";
  }
  return state !== "paired" && includesPair(highlights.ruledOutPairs, pair)
    ? "highlight-ruled-out"
    : "";
}

type ChoiceButtonProps = {
  choice: PairChoice;
  highlightClass: string;
  onTap: () => void;
};

function ChoiceButton({ choice, highlightClass, onTap }: ChoiceButtonProps) {
  const { pair, partnerNumber, partnerOperation, state } = choice;
  return (
    <button
      type="button"
      class={`choice ${state} ${highlightClass}`}
      aria-label={
        `${partnerNumber}, ${pair.smaller} ${partnerOperation} ` +
        `${pair.larger}`
      }
      aria-pressed={state === "paired"}
      disabled={state === "disabled"}
      onClick={onTap}
    >
      <ChoiceContents
        heading={String(partnerNumber)}
        pair={pair}
        operation={partnerOperation}
      />
    </button>
  );
}

type ChoiceContentsProps = {
  heading: string;
  pair: NumberPair;
  /** This is null for a pair that is not shown from the side of one of its grid numbers. */
  operation: Operation | null;
};

export function ChoiceContents({
  heading,
  pair,
  operation,
}: ChoiceContentsProps) {
  return (
    <>
      <span class="partner-number">{heading}</span>
      <span class="choice-calculation">
        <span>{pair.smaller}</span>
        <span>
          {operation === null ? "&" : <OperationSymbol operation={operation} />}
        </span>
        <span>{pair.larger}</span>
      </span>
    </>
  );
}
