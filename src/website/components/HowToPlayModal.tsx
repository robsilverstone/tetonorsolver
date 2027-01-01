import { calculate } from "../board/board.ts";
import type { Operation } from "../board/board.ts";
import { Modal } from "./Modal.tsx";
import { OperationSymbol } from "./OperationSymbol.tsx";

type Calculation = [number, Operation, number];

const exampleCalculations: Calculation[] = [
  [3, "×", 5],
  [2, "+", 9],
  [4, "×", 6],
  [4, "+", 6],
  [3, "+", 5],
  [2, "×", 9],
];
const exampleLine = [2, 3, 4, 5, 6, 9];
const blanksInLine = [3, 6];

/** Explains the rules of Tetonor, but not how to use the website. */
export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  const unfinishedLine = exampleLine.map((number) =>
    blanksInLine.includes(number) ? null : number,
  );
  return (
    <Modal title="How to play" onClose={onClose}>
      <p>
        The aim is to find the pairs of numbers that make everything in the
        grid. Each pair makes two of the grid numbers: one by adding, and the
        other by multiplying.
      </p>
      <p>For example, 3 and 5 make 8 and 15:</p>
      <GridPicture
        calculations={[
          [3, "+", 5],
          [3, "×", 5],
        ]}
      />

      <h3>Rules</h3>
      <ul>
        <li>Each cell in the grid belongs to one pair.</li>
        <li>
          The numbers in the pairs all come from the bottom strip, and each one
          is used once. If the strip has two 6s, they are both used.
        </li>
        <li>
          The bottom strip goes from smallest to largest. Some of it is blank,
          for you to work out.
        </li>
      </ul>

      <h3>Example</h3>
      <p>Here is a small puzzle:</p>
      <GridPicture calculations={exampleCalculations} filledNumbers={[]} />
      <LinePicture line={unfinishedLine} />
      <p>
        Say you start with 18. You could make it with 2 × 9, because 2 + 9 is
        11, which is also in the grid. Nothing else works: 3 × 6 would need a 9
        in the grid, and 1 × 18 would need a 19.
      </p>
      <GridPicture
        calculations={exampleCalculations}
        filledNumbers={[11, 18]}
        highlightedNumbers={[11, 18]}
      />
      <LinePicture line={unfinishedLine} highlightedNumbers={[2, 9]} />
      <p>
        Now 2 and 9 are used up, so you can work out the other pairs in the same
        way. This is the finished puzzle:
      </p>
      <GridPicture calculations={exampleCalculations} />
      <LinePicture line={exampleLine} />

      <h3>Privacy</h3>
      <p>
        This site uses GoatCounter to count visits and which features are used,
        to help improve it. It does not use cookies or store anything that
        identifies you.
      </p>
    </Modal>
  );
}

type GridPictureProps = {
  calculations: Calculation[];
  /** The grid numbers that have their calculations filled in, which is all of them unless this is given. */
  filledNumbers?: number[];
  highlightedNumbers?: number[];
};

function GridPicture({
  calculations,
  filledNumbers,
  highlightedNumbers = [],
}: GridPictureProps) {
  const widthClass = calculations.length === 2 ? "pair" : "quick";
  return (
    <div class={`grid picture-grid ${widthClass}`}>
      {calculations.map(([first, operation, second]) => {
        const gridNumber = calculate(first, operation, second);
        const isFilled = filledNumbers?.includes(gridNumber) ?? true;
        const isHighlighted = highlightedNumbers.includes(gridNumber);
        return (
          <div
            key={gridNumber}
            class={`cell ${isHighlighted ? "highlight-pair" : ""}`}
          >
            <span class="puzzle-number">{gridNumber}</span>
            <div class="choice-calculation">
              <span>{isFilled && first}</span>
              <span>
                {isFilled && <OperationSymbol operation={operation} />}
              </span>
              <span>{isFilled && second}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type LinePictureProps = {
  line: (number | null)[];
  highlightedNumbers?: number[];
};

function LinePicture({ line, highlightedNumbers = [] }: LinePictureProps) {
  return (
    <div class="picture-line whole-line">
      {line.map((number, index) => {
        const isHighlighted =
          number !== null && highlightedNumbers.includes(number);
        const isGiven = number !== null && !blanksInLine.includes(number);
        return (
          <span
            key={index}
            class={
              `picture-entry ${isHighlighted ? "highlighted" : ""} ` +
              `${isGiven ? "puzzle-number" : ""}`
            }
          >
            {number}
          </span>
        );
      })}
    </div>
  );
}
