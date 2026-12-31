import { Icon } from "./Icon.tsx";
import { Menu } from "./Menu.tsx";

type PuzzleActionsProps = {
  canCheck: boolean;
  canUndo: boolean;
  /** Whether the player can ask for a hint or a solution. */
  canGetHelp: boolean;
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

/** The buttons under the puzzle. */
export function PuzzleActions(props: PuzzleActionsProps) {
  const { canCheck, canUndo, canGetHelp, isFinished } = props;
  const { canPartlySolve, canSolveCell } = props;
  const { canClearToPuzzle, canClearEverything } = props;
  const { onCheck, onUndo, onGetHint } = props;
  const { onSolve, onPartialSolve, onSolveCell } = props;
  const { onClearToPuzzle, onClearEverything } = props;
  const solveContents = (
    <>
      <Icon name="solve" />
      Solve
    </>
  );
  return (
    <div class="puzzle-actions">
      <button type="button" disabled={!canCheck} onClick={onCheck}>
        <Icon name="check" />
        Check
      </button>
      <button type="button" disabled={!canUndo} onClick={onUndo}>
        <Icon name="undo" />
        Undo
      </button>
      <button type="button" disabled={!canGetHelp} onClick={onGetHint}>
        <Icon name="hint" />
        Hint
      </button>
      {isFinished ? (
        <button type="button" disabled={!canGetHelp} onClick={onSolve}>
          {solveContents}
        </button>
      ) : (
        <Menu
          buttonContents={solveContents}
          label="Ways to solve"
          className="action-menu"
          isDisabled={!canGetHelp}
        >
          <button type="button" onClick={onSolve}>
            Solve
          </button>
          <button
            type="button"
            disabled={!canPartlySolve}
            onClick={onPartialSolve}
          >
            Partial solve
            <span class="menu-note">Show all possible pairings</span>
          </button>
          <button type="button" disabled={!canSolveCell} onClick={onSolveCell}>
            Solve cell
            {!canSolveCell && (
              <span class="menu-note">Select a cell first</span>
            )}
          </button>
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
        <button
          type="button"
          disabled={!canClearToPuzzle}
          onClick={onClearToPuzzle}
        >
          Clear to base puzzle
        </button>
        <button
          type="button"
          disabled={!canClearEverything}
          onClick={onClearEverything}
        >
          Clear everything
        </button>
      </Menu>
    </div>
  );
}
