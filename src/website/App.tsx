import { useEffect, useRef, useState } from "preact/hooks";
import type { Difficulty } from "../puzzle/difficulty.ts";
import type { NumberPair, Puzzle } from "../puzzle/puzzle.ts";
import {
  createBoardFromPuzzle,
  createEmptyBoard,
  incompleteGridProblem,
  isComplete,
  isStillOnBoard,
} from "./board/board.ts";
import type {
  Board,
  CellEntries,
  CellField,
  NumberPlace,
  Operation,
} from "./board/board.ts";
import {
  changeCell,
  changeLine,
  fillInNumber,
  findNumber,
  fitsBetweenNeighbours,
} from "./board/boardEdits.ts";
import {
  changeOperation,
  deleteFromCell,
  typeInCell,
} from "./board/cellDeduction.ts";
import {
  listPairChoices,
  selectPair,
  unpairCell,
} from "./board/pairChoices.ts";
import type { ChoiceState } from "./board/pairChoices.ts";
import {
  emptyHistory,
  finishEdit,
  haveSameEntries,
  recordStep,
  takeLastStep,
} from "./board/undoHistory.ts";
import type { UndoHistory } from "./board/undoHistory.ts";
import { Grid } from "./components/Grid.tsx";
import { HintPanel } from "./components/HintPanel.tsx";
import { Line } from "./components/Line.tsx";
import type { HalfTypedNumber } from "./components/Line.tsx";
import { PairChoicesTable } from "./components/PairChoicesTable.tsx";
import { StepsPanel } from "./components/StepsPanel.tsx";
import { StorePuzzlePanel } from "./components/StorePuzzlePanel.tsx";
import { Toolbar } from "./components/Toolbar.tsx";
import { DevToolbar } from "./devPuzzles/DevToolbar.tsx";
import { TechniqueModal } from "./explanations/TechniqueModal.tsx";
import { highlightHint, noHighlights } from "./solving/highlights.ts";
import type { Highlights } from "./solving/highlights.ts";
import type { Hint } from "./solving/hintWriter.ts";
import { runInBackground } from "./solving/puzzleWorkerClient.ts";
import { readRecentGrids, rememberGrid } from "./solving/recentGrids.ts";
import { addPairsToBoard, countClashes } from "./solving/solutionLayout.ts";
import type { Clashes, PairLayout } from "./solving/solutionLayout.ts";
import {
  highlightSolution,
  listRuledOutPairs,
  listShownPairs,
} from "./solving/solutionView.ts";
import type { SolutionView } from "./solving/solutionView.ts";

const correctSoFarMessage = "Everything you have filled in so far is correct.";
const finishedMessage = "It's all correct!";
const alreadyCorrectMessage = "That number is already correct.";

type HintView = {
  /** The board that the hint was worked out from. */
  board: Board;
  hint: Hint;
  /** The part of the hint that was last pressed. */
  highlightedPartIndex: number;
};

type HalfTypedView = HalfTypedNumber & {
  /** The board without the number. Any other change to the board abandons the number. */
  board: Board;
};

/** What is showing around the puzzle, which clearing or replacing the puzzle closes. */
type OpenViews = {
  solutionView: SolutionView | null;
  showsPairChoices: boolean;
};

export function App() {
  const [board, setBoard] = useState(createEmptyBoard);
  const [wantsPairChoices, setWantsPairChoices] = useState(false);
  const [solutionView, setSolutionView] = useState<SolutionView | null>(null);
  const [hintView, setHintView] = useState<HintView | null>(null);
  /** What checking the board found, until the player does anything else. */
  const [clashes, setClashes] = useState<Clashes | null>(null);
  const [halfTypedView, setHalfTypedView] = useState<HalfTypedView | null>(
    null,
  );
  /** The last number that the player selected, which stays selected while they press a button. */
  const [selectedPlace, setSelectedPlace] = useState<NumberPlace | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [undoHistory, setUndoHistory] =
    useState<UndoHistory<OpenViews>>(emptyHistory);
  /** The technique that is being explained, or null if none is. */
  const [openTechnique, setOpenTechnique] = useState<string | null>(null);
  /** What is being worked out in the background, or null if nothing is. */
  const [workingMessage, setWorkingMessage] = useState<string | null>(null);
  const puzzleElement = useRef<HTMLDivElement>(null);

  const shownPairs =
    solutionView === null ? [] : listShownPairs(solutionView, board);
  const shownBoard = addPairsToBoard(board, shownPairs);
  const ruledOutPairs =
    solutionView === null ? [] : listRuledOutPairs(solutionView);
  const highlights = findHighlights();

  const isPuzzleStored = board.givenLine !== null;
  // Undoing can go back to before the puzzle was stored, and then there is nothing to show yet.
  const showsPairChoices = wantsPairChoices && isPuzzleStored;
  const isSolved = solutionView !== null;
  const hasHint = hintView !== null;
  const isChecked = clashes !== null;
  const isAllCorrect = isChecked && countClashes(clashes) === 0;
  const correctMessage = board.cells.every(isComplete)
    ? finishedMessage
    : correctSoFarMessage;
  const checkResult = isAllCorrect ? correctMessage : null;
  const isGridFilled = board.cells.every(
    ({ gridNumber }) => gridNumber !== null,
  );
  const isWorking = workingMessage !== null;
  const isReadOnly = isSolved || isWorking;

  // On a phone the buttons fill much of the screen, so this makes sure the puzzle can be seen.
  const stageIndex = solutionView?.stageIndex;
  useEffect(() => {
    if (isSolved || hasHint || isChecked) {
      puzzleElement.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [isSolved, stageIndex, hasHint, isChecked]);

  function findHighlights(): Highlights {
    if (solutionView !== null) {
      return highlightSolution(solutionView, shownPairs);
    }
    return hintView === null
      ? noHighlights
      : highlightHint(
          hintView.hint.parts[hintView.highlightedPartIndex],
          board,
        );
  }

  function closePanels() {
    setSolutionView(null);
    setHintView(null);
    setClashes(null);
    setMessage(null);
  }

  function runTask(task: () => Promise<void>, description?: string) {
    if (!isWorking) {
      closePanels();
    }
    return runTaskBesidePanels(task, description);
  }

  async function runTaskBesidePanels(
    task: () => Promise<void>,
    description = "Working…",
  ) {
    if (isWorking) {
      return;
    }
    setWorkingMessage(description);
    try {
      await task();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setWorkingMessage(null);
    }
  }

  function storePuzzle() {
    return runTask(async () => {
      const result = await runInBackground("findProblemWithPuzzle", board);
      if (result === null) {
        setBoard({ ...board, givenLine: board.line });
      } else {
        setMessage(result.problem);
      }
    });
  }

  function solve() {
    return runTask(async () => {
      const result = await runInBackground("solve", board);
      if ("problem" in result) {
        setMessage(result.problem);
      } else {
        await showSolution(result.solutions, 0);
        setWantsPairChoices(true);
      }
    });
  }

  /** Works out the stages for one solution at a time, because there can be many solutions. */
  async function showSolution(
    solutions: PairLayout[][],
    solutionIndex: number,
  ) {
    const stages = await runInBackground(
      "explainSolution",
      board,
      solutions,
      solutionIndex,
    );
    setSolutionView({
      solutions,
      solutionIndex,
      stages,
      stageIndex: null,
      highlightedStepIndex: 0,
      tappedPair: null,
    });
  }

  function partlySolve() {
    closePanels();
    if (isGridFilled) {
      setWantsPairChoices(true);
    } else {
      setMessage(incompleteGridProblem);
    }
  }

  function unsolve() {
    closePanels();
    setWantsPairChoices(false);
  }

  function generate(difficulty: Difficulty) {
    return runTask(async () => {
      const puzzle = await runInBackground(
        "generate",
        difficulty,
        readRecentGrids(),
      );
      rememberGrid(puzzle.grid);
      replacePuzzle(createBoardFromPuzzle(puzzle));
    }, `Finding a puzzle: ${difficulty.name}…`);
  }

  function getHint() {
    return runTask(async () => {
      const result = await runInBackground("findHint", board);
      if ("problem" in result) {
        setMessage(result.problem);
      } else {
        setHintView({ board, hint: result, highlightedPartIndex: 0 });
      }
    });
  }

  function check() {
    return runTask(async () => {
      const result = await runInBackground("checkBoard", board);
      if ("problem" in result) {
        setMessage(result.problem);
      } else {
        if (result.finishedBoard !== null) {
          changeBoard(result.finishedBoard, null);
        }
        setClashes(result.clashes);
      }
    });
  }

  function solveCell(place: NumberPlace) {
    // A hint stays open, because it may still be true afterwards.
    return runTaskBesidePanels(async () => {
      const result = await runInBackground("findCorrectNumber", board, place);
      if (typeof result !== "number") {
        setMessage(result.problem);
      } else if (result === findNumber(board, place)) {
        setMessage(alreadyCorrectMessage);
      } else {
        changeBoard(fillInNumber(board, place, result), null);
      }
    });
  }

  function clearEverything() {
    if (!isWorking) {
      replacePuzzle(createEmptyBoard());
    }
  }

  function loadPuzzle(puzzle: Puzzle, showcasedTechnique?: string) {
    if (!isWorking) {
      const newBoard = createBoardFromPuzzle(puzzle);
      replacePuzzle({ ...newBoard, showcasedTechnique });
    }
  }

  function replacePuzzle(newBoard: Board) {
    rememberBoardBefore(newBoard, null, { solutionView, showsPairChoices });
    unsolve();
    setSelectedPlace(null);
    setBoard(newBoard);
  }

  /** Lets the player undo a change, unless it leaves everything as it was. */
  function rememberBoardBefore(
    changedBoard: Board,
    edit: string | null,
    closedViews: OpenViews | null,
  ) {
    if (!haveSameEntries(board, changedBoard)) {
      setUndoHistory((history) =>
        recordStep(history, { board, closedViews }, edit),
      );
    }
  }

  function undo() {
    const lastStep = takeLastStep(undoHistory, board);
    if (isReadOnly || lastStep === null) {
      return;
    }
    const { board: earlierBoard, closedViews } = lastStep.step;
    setUndoHistory(lastStep.history);
    showBoard(earlierBoard);
    if (closedViews !== null) {
      setSolutionView(closedViews.solutionView);
      setWantsPairChoices(closedViews.showsPairChoices);
    }
  }

  function typeInGrid<Field extends CellField>(
    cellIndex: number,
    field: Field,
    value: CellEntries[Field],
  ) {
    showAfterTyping(
      changeCell(board, cellIndex, (cell) => typeInCell(cell, field, value)),
      `${field} ${cellIndex}`,
    );
  }

  function typeInLine(lineIndex: number, value: number) {
    const place = `line ${lineIndex}`;
    if (fitsBetweenNeighbours(board, lineIndex, value)) {
      showAfterTyping(changeLine(board, lineIndex, value), place);
    } else {
      showHalfTypedNumber({ lineIndex, number: value }, `typing in ${place}`);
    }
  }

  function deleteFromLine(lineIndex: number, value: number | null) {
    const place = `line ${lineIndex}`;
    if (value === null || fitsBetweenNeighbours(board, lineIndex, value)) {
      showAfterDeleting(changeLine(board, lineIndex, value), place);
    } else {
      showHalfTypedNumber(
        { lineIndex, number: value },
        `deleting from ${place}`,
      );
    }
  }

  /** Shows the digits so far while leaving the place in the line blank, so nothing is worked out from them. */
  function showHalfTypedNumber(halfTypedNumber: HalfTypedNumber, edit: string) {
    const changedBoard = changeLine(board, halfTypedNumber.lineIndex, null);
    changeBoard(changedBoard, edit);
    // The board may be the same as before, but the player can see what they are typing.
    setClashes(null);
    setMessage(null);
    setHalfTypedView({ ...halfTypedNumber, board: changedBoard });
  }

  /** Shows a changed board, and closes anything that was only true before the change. */
  function showBoard(changedBoard: Board) {
    setBoard(changedBoard);
    // Typing something that gets refused changes nothing.
    if (!haveSameEntries(board, changedBoard)) {
      setClashes(null);
      setMessage(null);
    }
    if (hintView !== null && !isStillOnBoard(hintView.board, changedBoard)) {
      setHintView(null);
    }
  }

  /** The edit's name says where it is, so that typing and deleting in one place are separate steps. */
  function changeBoard(changedBoard: Board, edit: string | null) {
    rememberBoardBefore(changedBoard, edit, null);
    showBoard(changedBoard);
  }

  function showAfterTyping(changedBoard: Board, place: string) {
    changeBoard(changedBoard, `typing in ${place}`);
  }

  function showAfterDeleting(changedBoard: Board, place: string) {
    changeBoard(changedBoard, `deleting from ${place}`);
  }

  function changeSign(cellIndex: number, operation: Operation | null) {
    const changedBoard = changeCell(board, cellIndex, (cell) =>
      changeOperation(cell, operation),
    );
    changeBoard(changedBoard, null);
  }

  /** Opens a step, or closes it if it is already open. The finished solution has nothing to open. */
  function pressStep(stepIndex: number) {
    if (solutionView === null) {
      return;
    }
    const { stages, stageIndex } = solutionView;
    const canOpen = stepIndex < stages.length && stepIndex !== stageIndex;
    setSolutionView({
      ...solutionView,
      stageIndex: canOpen ? stepIndex : null,
      highlightedStepIndex: stepIndex,
      tappedPair: null,
    });
  }

  function selectCell(cellIndex: number, field: CellField) {
    setUndoHistory(finishEdit);
    const isSmallNumber = field === "firstOperand" || field === "secondOperand";
    setSelectedPlace(isSmallNumber ? { cellIndex, field } : null);
    highlightTappedCell(cellIndex);
  }

  function selectLineNumber(lineIndex: number) {
    setUndoHistory(finishEdit);
    setSelectedPlace({ lineIndex });
    highlightTappedPair((pair) => pair.lineIndexes.includes(lineIndex));
  }

  function tapPairChoice(
    cellIndex: number,
    pair: NumberPair,
    state: ChoiceState,
  ) {
    if (isSolved && state === "paired") {
      highlightTappedCell(cellIndex);
    }
    if (!isReadOnly) {
      changeBoard(
        state === "paired"
          ? unpairCell(board, cellIndex)
          : selectPair(board, cellIndex, pair),
        null,
      );
    }
  }

  function highlightTappedCell(cellIndex: number) {
    highlightTappedPair(
      (pair) => pair.sumCell === cellIndex || pair.productCell === cellIndex,
    );
  }

  function highlightTappedPair(isTapped: (pair: PairLayout) => boolean) {
    if (solutionView !== null) {
      const solutionPairs = solutionView.solutions[solutionView.solutionIndex];
      const tappedPair =
        [...shownPairs, ...solutionPairs].find(isTapped) ?? null;
      setSolutionView({ ...solutionView, tappedPair });
    }
  }

  return (
    <>
      <header>
        <h1>Tetonor</h1>
        <Toolbar
          isPuzzleStored={isPuzzleStored}
          isSolved={isSolved}
          isPartlySolved={showsPairChoices}
          onSolve={solve}
          onPartialSolve={partlySolve}
          onUnsolve={unsolve}
          canUndo={!isSolved && takeLastStep(undoHistory, board) !== null}
          onGetHint={getHint}
          canSolveCell={isPuzzleStored && !isSolved && selectedPlace !== null}
          onSolveCell={() => solveCell(selectedPlace!)}
          canCheck={isGridFilled && !isSolved}
          onCheck={check}
          onUndo={undo}
          onClear={clearEverything}
          onGenerate={generate}
        />
        {import.meta.env.DEV && <DevToolbar onChoose={loadPuzzle} />}
      </header>
      <main>
        <div class="puzzle" ref={puzzleElement}>
          <Grid
            enteredBoard={board}
            shownBoard={shownBoard}
            highlights={highlights}
            selectedPlace={isSolved ? null : selectedPlace}
            clashes={clashes}
            isPuzzleStored={isPuzzleStored}
            isReadOnly={isReadOnly}
            onType={typeInGrid}
            onDelete={(cellIndex, field, value) =>
              showAfterDeleting(
                changeCell(board, cellIndex, (cell) =>
                  deleteFromCell(cell, field, value),
                ),
                `${field} ${cellIndex}`,
              )
            }
            onChangeOperation={changeSign}
            onSelect={selectCell}
          />
          <Line
            enteredLine={board.line}
            shownLine={shownBoard.line}
            halfTypedNumber={
              !isSolved && halfTypedView?.board === board ? halfTypedView : null
            }
            highlights={highlights}
            selectedPlace={isSolved ? null : selectedPlace}
            clashes={clashes}
            isReadOnly={isReadOnly}
            onType={typeInLine}
            onDelete={deleteFromLine}
            onSelect={selectLineNumber}
            onLeave={() => setHalfTypedView(null)}
          />
        </div>
        {showsPairChoices && (
          <PairChoicesTable
            rows={listPairChoices(shownBoard, ruledOutPairs)}
            highlights={highlights}
            onTap={tapPairChoice}
          />
        )}
        {isWorking && !isSolved && (
          <p class="panel working">
            <span class="spinner" />
            {workingMessage}
          </p>
        )}
        {!isPuzzleStored && !isWorking && (
          <StorePuzzlePanel
            problem={message}
            checkResult={checkResult}
            onStore={storePuzzle}
          />
        )}
        {isPuzzleStored && message !== null && (
          <p class="panel" role="alert">
            {message}
          </p>
        )}
        {isPuzzleStored && checkResult !== null && (
          <p class="panel" role="status">
            {checkResult}
          </p>
        )}
        {hintView !== null && (
          <HintPanel
            hint={hintView.hint}
            highlightedPartIndex={hintView.highlightedPartIndex}
            onPressPart={(highlightedPartIndex) =>
              setHintView({ ...hintView, highlightedPartIndex })
            }
          />
        )}
        {solutionView !== null && (
          <StepsPanel
            stages={solutionView.stages}
            openStageIndex={solutionView.stageIndex}
            highlightedStepIndex={solutionView.highlightedStepIndex}
            solutionCount={solutionView.solutions.length}
            solutionIndex={solutionView.solutionIndex}
            onPressStep={pressStep}
            onOpenTechnique={setOpenTechnique}
            onSelectSolution={(solutionIndex) =>
              runTaskBesidePanels(() =>
                showSolution(solutionView.solutions, solutionIndex),
              )
            }
          />
        )}
      </main>
      {openTechnique !== null && (
        <TechniqueModal
          techniqueName={openTechnique}
          onClose={() => setOpenTechnique(null)}
        />
      )}
    </>
  );
}
