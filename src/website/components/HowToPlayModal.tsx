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
const blanksInLineRules = [9];
const blanksInLine = [3, 9];
const blanksInLineExample1 = [3];

/** Explains the rules of Tetonor, but not how to use the website. */
export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  const unfinishedLine = (blanks: number[]) =>
    exampleLine.map((number) => (blanks.includes(number) ? null : number));
  return (
    <Modal title="How to play" onClose={onClose}>
      <p>
        Your goal is to fill in every number in the grid, and in the strip below
        it.
      </p>
      <p>
        The numbers in the strip pair up. Together, each pair will add together
        to make one of the numbers in the grid, and multiply to make another
        grid number.
      </p>
      <GridPicture
        calculations={exampleCalculations}
        filledNumbers={[8, 15]}
        highlightedNumbers={[8, 15]}
      />
      <LinePicture
        line={unfinishedLine(blanksInLineRules)}
        highlightedNumbers={[3, 5]}
      />
      <p>
        Once a pair of numbers has been used, they cannot be used again. There
        will be blanks in the strip, and you'll need to figure out what they
        are.
      </p>
      <p>
        Numbers in the strip are listed in ascending order. If you're on a small
        screen and see two rows of 8, these will increase left to right on the
        first row, and then continue left to right on the second.
      </p>
      <h3>A worked example</h3>
      <p>
        Here's a small puzzle. A good place to start is to take a grid number,
        and figure out which other grid numbers it can pair with.
      </p>
      <GridPicture calculations={exampleCalculations} filledNumbers={[]} />
      <LinePicture line={unfinishedLine(blanksInLine)} />
      <p>Take 18 for example.</p>
      <p>18 could come from addition, say from 1 + 17, or 2 + 16. But:</p>
      <ul>
        <li>
          If it's from 1 + 17 you'd need a grid number for 1 × 17 ={" "}
          <strong>17</strong>, and 17 isn't in the grid.
        </li>
        <li>
          Or you'd need 2 × 16 = <strong>32</strong>, but 32's bigger than the
          grid's largest number.
        </li>
      </ul>
      <p>So maybe 18 comes from multiplication. </p>
      <ul>
        <li>
          1 × 18's no good, because 1 + 18 = <strong>19</strong> is not in the
          grid.
        </li>
        <li>
          But 2 × 9 does work, because 2 + 9 = <strong>11</strong>, and 11 is in
          the grid!
        </li>
        <li>
          And obviously 3 × 6 cannot, because 3 + 6 = <strong>9</strong>, and
          there's no 9.
        </li>
      </ul>
      <p>
        So 18 pairs with 11. We can fill 2 + 9 and 2 × 9 into the grid, and add
        9 to the strip.
      </p>

      <GridPicture
        calculations={exampleCalculations}
        filledNumbers={[11, 18]}
        highlightedNumbers={[11, 18]}
      />
      <LinePicture
        line={unfinishedLine(blanksInLineExample1)}
        highlightedNumbers={[2, 9]}
      />
      <p>The next step might be to look at the 6 in the strip. </p>
      <p>
        Now that 18's paired, the only number left in the grid that 6 can
        multiply into is <strong>24</strong> (6 × 4). And because 6 + 4 ={" "}
        <strong>10</strong>, that means 24 and 10 must pair up.
      </p>
      <p>You'd then be inches from completing the puzzle.</p>
      <GridPicture calculations={exampleCalculations} />
      <LinePicture line={exampleLine} />

      <h3>A quick note about analytics</h3>
      <p>
        To help improve the site, we count visits and track which features are
        used. We don't use cookies or store anything that identifies you. The
        analytics tool we use is GoatCounter.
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
