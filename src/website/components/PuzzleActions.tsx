import { Icon } from "./Icon.tsx";
import { Menu } from "./Menu.tsx";

type PuzzleActionsProps = {
  /** Whether there is room to show every option, and not only the menus that open them. */
  showsEveryOption: boolean;
  canCheck: boolean;
  canUndo: boolean;
  canGetHint: boolean;
  canSolve: boolean;
  canPartlySolve: boolean;
  canSolveCell: boolean;
  canClearToPuzzle: boolean;
  canClearEverything: boolean;
  /** Whether the player has filled in every cell correctly, which leaves only the steps to look at. */
  isFinished: boolean;
  onCheck: () => void;
  onUndo: () => void;
  onGetHint: () => void;
  onSolve: () => void;
  onPartialSolve: () => void;
  onSolveCell: () => void;
  onClearToPuzzle: () => void;
  onClearEverything: () => void;
};

/** The buttons for working on the puzzle. */
export function PuzzleActions(props: PuzzleActionsProps) {
  const { showsEveryOption, canSolve, isFinished } = props;
  const { canClearToPuzzle, canClearEverything, onSolve } = props;
  if (showsEveryOption) {
    return (
      <div class="puzzle-actions every-option">
        <div class="action-row main-actions">
          <MainActions {...props} />
        </div>
        <div class="action-row">
          <SolveCellButton {...props} />
          <PartialSolveButton {...props} />
          <SolvePuzzleButton {...props} />
        </div>
        <div class="action-row">
          <ClearToPuzzleButton {...props} />
          {canClearEverything && <ClearEverythingButton {...props} />}
        </div>
      </div>
    );
  }
  const solveContents = (
    <>
      <Icon name="solve" />
      Solve
    </>
  );
  return (
    <div class="puzzle-actions">
      <MainActions {...props} />
      {isFinished ? (
        <button type="button" disabled={!canSolve} onClick={onSolve}>
          {solveContents}
        </button>
      ) : (
        <Menu
          buttonContents={solveContents}
          label="Ways to solve"
          className="action-menu"
          isDisabled={!canSolve}
        >
          <SolveCellButton {...props} />
          <PartialSolveButton {...props} />
          <SolvePuzzleButton {...props} />
        </Menu>
      )}
      <Menu
        buttonContents={
          <>
            <Icon name="clear" />
            Clear
          </>
        }
        label="Ways to clear"
        className="action-menu"
        isDisabled={!canClearToPuzzle && !canClearEverything}
      >
        <ClearToPuzzleButton {...props} />
        <ClearEverythingButton {...props} />
      </Menu>
    </div>
  );
}

function MainActions(props: PuzzleActionsProps) {
  const { canCheck, canUndo, canGetHint } = props;
  const { onCheck, onUndo, onGetHint } = props;
  return (
    <>
      <button type="button" disabled={!canCheck} onClick={onCheck}>
        <Icon name="check" />
        Check
      </button>
      <button type="button" disabled={!canUndo} onClick={onUndo}>
        <Icon name="undo" />
        Undo
      </button>
      <button type="button" disabled={!canGetHint} onClick={onGetHint}>
        <Icon name="hint" />
        Hint
      </button>
    </>
  );
}

function SolvePuzzleButton({ canSolve, onSolve }: PuzzleActionsProps) {
  return (
    <button type="button" disabled={!canSolve} onClick={onSolve}>
      Solve puzzle
    </button>
  );
}

function PartialSolveButton(props: PuzzleActionsProps) {
  const { canSolve, canPartlySolve, isFinished, onPartialSolve } = props;
  return (
    <button
      type="button"
      disabled={!canSolve || isFinished || !canPartlySolve}
      onClick={onPartialSolve}
    >
      Partial solve
      <span class="menu-note">Show all possible pairings</span>
    </button>
  );
}

function SolveCellButton(props: PuzzleActionsProps) {
  const { canSolve, canSolveCell, isFinished, onSolveCell } = props;
  const canFillIn = canSolve && !isFinished;
  return (
    <button
      type="button"
      disabled={!canFillIn || !canSolveCell}
      onClick={onSolveCell}
    >
      Solve cell
      {canFillIn && !canSolveCell && (
        <span class="menu-note">Select a cell first</span>
      )}
    </button>
  );
}

function ClearToPuzzleButton(props: PuzzleActionsProps) {
  const { canClearToPuzzle, onClearToPuzzle } = props;
  return (
    <button
      type="button"
      disabled={!canClearToPuzzle}
      onClick={onClearToPuzzle}
    >
      Clear to base puzzle
    </button>
  );
}

function ClearEverythingButton(props: PuzzleActionsProps) {
  const { canClearEverything, onClearEverything } = props;
  return (
    <button
      type="button"
      disabled={!canClearEverything}
      onClick={onClearEverything}
    >
      Clear everything
    </button>
  );
}
