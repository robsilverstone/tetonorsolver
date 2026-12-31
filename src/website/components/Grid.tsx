import type {
  Board,
  BoardCell,
  CellEntries,
  CellField,
  NumberPlace,
  Operation,
} from "../board/board.ts";
import { NumberInput, OperationButton } from "./EntryInput.tsx";
import type { Highlights } from "../solving/highlights.ts";
import type { Clashes } from "../solving/solutionLayout.ts";

const GRID_WIDTH = 4;

type CellActions = {
  onType: <Field extends CellField>(
    cellIndex: number,
    field: Field,
    value: CellEntries[Field],
  ) => void;
  onDelete: <Field extends CellField>(
    cellIndex: number,
    field: Field,
    value: CellEntries[Field] | null,
  ) => void;
  onChangeOperation: (cellIndex: number, operation: Operation | null) => void;
  onSelect: (cellIndex: number, field: CellField) => void;
};

type GridProps = CellActions & {
  /** What the player filled in. */
  enteredBoard: Board;
  /** What to show, including anything that solving has added. */
  shownBoard: Board;
  highlights: Highlights;
  selectedPlace: NumberPlace | null;
  /** What checking the puzzle found, or null if it has not been checked. */
  clashes: Clashes | null;
  isPuzzleStored: boolean;
  isReadOnly: boolean;
};

export function Grid({
  enteredBoard,
  shownBoard,
  highlights,
  selectedPlace,
  clashes,
  ...cellProps
}: GridProps) {
  return (
    <section class="grid" aria-label="Grid">
      {shownBoard.cells.map((shownCell, cellIndex) => (
        <GridCell
          {...cellProps}
          key={cellIndex}
          cellIndex={cellIndex}
          enteredCell={enteredBoard.cells[cellIndex]}
          shownCell={shownCell}
          highlightClass={
            highlights.cellIndexes.includes(cellIndex) ? "highlight-pair" : ""
          }
          selectedField={
            selectedPlace !== null &&
            "field" in selectedPlace &&
            selectedPlace.cellIndex === cellIndex
              ? selectedPlace.field
              : null
          }
          wrongFields={clashes?.fieldsByCell[cellIndex] ?? []}
        />
      ))}
    </section>
  );
}

type GridCellProps = CellActions & {
  cellIndex: number;
  enteredCell: BoardCell;
  shownCell: BoardCell;
  highlightClass: string;
  selectedField: CellField | null;
  wrongFields: CellField[];
  isPuzzleStored: boolean;
  isReadOnly: boolean;
};

function GridCell(props: GridCellProps) {
  const {
    cellIndex,
    enteredCell,
    shownCell,
    highlightClass,
    selectedField,
    wrongFields,
    isPuzzleStored,
    isReadOnly,
  } = props;
  const { onType, onDelete, onChangeOperation, onSelect } = props;
  const row = Math.floor(cellIndex / GRID_WIDTH) + 1;
  const column = (cellIndex % GRID_WIDTH) + 1;

  function createInputProps<Field extends CellField>(
    field: Field,
    description: string,
    className: string,
  ) {
    const addedClass = enteredCell[field] === null ? "added" : "";
    const selectedClass = selectedField === field ? "selected" : "";
    const wrongClass = wrongFields.includes(field) ? "wrong" : "";
    return {
      value: shownCell[field] as CellEntries[Field] | null,
      label: `${description}, row ${row}, column ${column}`,
      className: `${className} ${addedClass} ${selectedClass} ${wrongClass}`,
      isReadOnly,
      // The small cells are for solving, so they wait until the puzzle itself has been stored.
      isDisabled: field !== "gridNumber" && !isPuzzleStored,
      onType: (value: CellEntries[Field]) => onType(cellIndex, field, value),
      onDelete: (value: CellEntries[Field] | null) =>
        onDelete(cellIndex, field, value),
      onSelect: () => onSelect(cellIndex, field),
    };
  }

  return (
    <div class={`cell ${highlightClass}`}>
      <NumberInput
        {...createInputProps("gridNumber", "Grid number", "grid-number")}
      />
      <div class="calculation">
        <NumberInput
          {...createInputProps("firstOperand", "First number", "operand")}
        />
        <OperationButton
          {...createInputProps("operation", "Plus or times", "operation")}
          onChange={(operation) => onChangeOperation(cellIndex, operation)}
        />
        <NumberInput
          {...createInputProps("secondOperand", "Second number", "operand")}
        />
      </div>
    </div>
  );
}
