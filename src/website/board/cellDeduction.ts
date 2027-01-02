import { calculate, cellFields } from "./board.ts";
import type {
  BoardCell,
  CellEntries,
  CellField,
  OperandField,
  Operation,
} from "./board.ts";

const HIGHEST_NUMBER = 999;

/** Fills in a field, then any others that can only have one value. */
export function typeInCell<Field extends CellField>(
  cell: BoardCell,
  field: Field,
  value: CellEntries[Field],
): BoardCell {
  const typedCell: BoardCell = { ...cell, deducedFields: [] };
  for (const deducedField of cell.deducedFields) {
    typedCell[deducedField] = null;
  }
  return fillDeducedFields({ ...typedCell, [field]: value });
}

/** Changes a field without filling in any others, so that deleted numbers do not come straight back. */
export function deleteFromCell<Field extends CellField>(
  cell: BoardCell,
  field: Field,
  value: CellEntries[Field] | null,
): BoardCell {
  const deducedFields = cell.deducedFields.filter(
    (deducedField) => deducedField !== field,
  );
  return { ...cell, [field]: value, deducedFields };
}

/** Leaves the numbers alone, so that the player can try each sign without losing anything. */
export function changeOperation(
  cell: BoardCell,
  operation: Operation | null,
): BoardCell {
  const deducedFields = cell.deducedFields.filter(
    (deducedField) => deducedField !== "operation",
  );
  return { ...cell, operation, deducedFields };
}

/**
 * Changes the sign, and works out the other number again from the one that the player has just changed. If no whole number
 * works, this only takes out a number that was worked out, and not one that the player entered.
 */
export function changeOperationAndOtherOperand(
  cell: BoardCell,
  operation: Operation | null,
  changedField: OperandField,
): BoardCell {
  const changedCell = changeOperation(cell, operation);
  const otherField =
    changedField === "firstOperand" ? "secondOperand" : "firstOperand";
  const otherOperand = findOtherOperand(changedCell, changedField);
  if (otherOperand === null && !cell.deducedFields.includes(otherField)) {
    return changedCell;
  }
  const deducedFields = changedCell.deducedFields.filter(
    (field) => field !== otherField,
  );
  return {
    ...changedCell,
    [otherField]: otherOperand,
    deducedFields:
      otherOperand === null ? deducedFields : [...deducedFields, otherField],
  };
}

/** Finds the whole number that makes the grid number, or null if there is none. */
function findOtherOperand(
  { gridNumber, operation, ...operands }: BoardCell,
  knownField: OperandField,
): number | null {
  const knownOperand = operands[knownField];
  if (gridNumber === null || operation === null || knownOperand === null) {
    return null;
  }
  const otherOperand =
    operation === "+" ? gridNumber - knownOperand : gridNumber / knownOperand;
  return Number.isInteger(otherOperand) && otherOperand > 0
    ? otherOperand
    : null;
}

function fillDeducedFields(cell: BoardCell): BoardCell {
  const blankFields = cellFields.filter((field) => cell[field] === null);
  const filledCount = cellFields.length - blankFields.length;
  const completions = listCompletions(cell);
  if (filledCount < 2 || completions.length === 0) {
    return cell;
  }
  const [firstCompletion] = completions;
  const deducedFields = blankFields.filter((field) =>
    completions.every(
      (completion) => completion[field] === firstCompletion[field],
    ),
  );
  const deducedEntries = Object.fromEntries(
    deducedFields.map((field) => [field, firstCompletion[field]]),
  );
  return { ...cell, ...deducedEntries, deducedFields };
}

/** Lists every way to fill in the whole cell that agrees with what is already there. */
function listCompletions(cell: BoardCell): CellEntries[] {
  const completions =
    cell.gridNumber === null
      ? listCalculations(cell)
      : listWaysToMake(cell.gridNumber);
  return completions.filter((completion) =>
    cellFields.every(
      (field) => cell[field] === null || cell[field] === completion[field],
    ),
  );
}

/** Without a grid number, the other three fields are all needed to work it out. */
function listCalculations({
  firstOperand,
  operation,
  secondOperand,
}: BoardCell): CellEntries[] {
  if (firstOperand === null || operation === null || secondOperand === null) {
    return [];
  }
  const gridNumber = calculate(firstOperand, operation, secondOperand);
  return gridNumber > HIGHEST_NUMBER
    ? []
    : [{ gridNumber, firstOperand, operation, secondOperand }];
}

function listWaysToMake(gridNumber: number): CellEntries[] {
  const ways: CellEntries[] = [];
  for (let firstOperand = 1; firstOperand <= gridNumber; firstOperand++) {
    if (firstOperand < gridNumber) {
      ways.push({
        gridNumber,
        firstOperand,
        operation: "+",
        secondOperand: gridNumber - firstOperand,
      });
    }
    if (gridNumber % firstOperand === 0) {
      ways.push({
        gridNumber,
        firstOperand,
        operation: "×",
        secondOperand: gridNumber / firstOperand,
      });
    }
  }
  return ways;
}
