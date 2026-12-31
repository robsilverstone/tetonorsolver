import type { Difficulty } from "../../puzzle/difficulty.ts";
import { GenerateMenu } from "./GenerateMenu.tsx";

type ToolbarProps = {
  isPuzzleStored: boolean;
  isSolved: boolean;
  isPartlySolved: boolean;
  canUndo: boolean;
  canSolveCell: boolean;
  canCheck: boolean;
  onSolve: () => void;
  onPartialSolve: () => void;
  onUnsolve: () => void;
  onGetHint: () => void;
  onSolveCell: () => void;
  onCheck: () => void;
  onUndo: () => void;
  onClear: () => void;
  onGenerate: (difficulty: Difficulty) => void;
};

export function Toolbar(props: ToolbarProps) {
  const { isPuzzleStored, isSolved, isPartlySolved } = props;
  const { canUndo, canSolveCell, canCheck } = props;
  const {
    onSolve,
    onPartialSolve,
    onUnsolve,
    onGetHint,
    onSolveCell,
    onCheck,
    onUndo,
    onClear,
    onGenerate,
  } = props;
  return (
    <div class="toolbar">
      <button
        type="button"
        class="main-button"
        disabled={!isPuzzleStored || isSolved}
        onClick={onSolve}
      >
        Solve
      </button>
      <button
        type="button"
        disabled={!isPuzzleStored || isSolved || isPartlySolved}
        onClick={onPartialSolve}
      >
        Partial solve
      </button>
      <button
        type="button"
        disabled={!isSolved && !isPartlySolved}
        onClick={onUnsolve}
      >
        Unsolve
      </button>
      <button
        type="button"
        disabled={!isPuzzleStored || isSolved}
        onClick={onGetHint}
      >
        Get hint
      </button>
      <button type="button" disabled={!canSolveCell} onClick={onSolveCell}>
        Solve cell
      </button>
      <button type="button" disabled={!canCheck} onClick={onCheck}>
        Check
      </button>
      <button
        type="button"
        class="undo-button"
        disabled={!canUndo}
        onClick={onUndo}
      >
        Undo
      </button>
      <button type="button" onClick={onClear}>
        Clear everything
      </button>
      <GenerateMenu onGenerate={onGenerate} />
    </div>
  );
}
