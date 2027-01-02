import { useEffect, useRef, useState } from "preact/hooks";
import { difficulties } from "../puzzle/difficulty.ts";
import type { Difficulty } from "../puzzle/difficulty.ts";
import type { NumberPair, Puzzle } from "../puzzle/puzzle.ts";
import {
  createBoardFromPuzzle,
  clearEntries,
  createEmptyBoard,
  findGivenLine,
  incompleteGridProblem,
  isComplete,
  isStillOnBoard,
} from "./board/board.ts";
import type {
  Board,
  CellEntries,
  CellField,
  NumberPlace,
  OperandField,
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
  changeOperationAndOtherOperand,
  deleteFromCell,
  typeInCell,
} from "./board/cellDeduction.ts";
import {
  findUsedGivenIndexes,
  listNumbersToPlace,
  listPairChoices,
  selectPair,
  unpairCell,
  isFinished,
  layOutPlacedPairs,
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
import { CloseButton } from "./components/CloseButton.tsx";
import { HintPanel } from "./components/HintPanel.tsx";
import { Line } from "./components/Line.tsx";
import type { HalfTypedNumber } from "./components/Line.tsx";
import { PairChoicesTable } from "./components/PairChoicesTable.tsx";
import { StepsPanel } from "./components/StepsPanel.tsx";
import { StorePuzzlePanel } from "./components/StorePuzzlePanel.tsx";
import { PuzzleActions } from "./components/PuzzleActions.tsx";
import { DifficultyMenu } from "./components/DifficultyMenu.tsx";
import { DevToolbar } from "./devPuzzles/DevToolbar.tsx";
import { TechniqueModal } from "./explanations/TechniqueModal.tsx";
import {
  highlightHint,
  highlightPairs,
  noHighlights,
} from "./solving/highlights.ts";
import type { Highlights } from "./solving/highlights.ts";
import type { Hint, Mistakes } from "./solving/hintWriter.ts";
import {
  cancelBackgroundTask,
  runInBackground,
} from "./solving/puzzleWorkerClient.ts";
import { findNewPuzzle } from "./solving/newPuzzle.ts";
import { rememberGrid } from "./solving/recentGrids.ts";
import { downloadStoredPuzzles } from "./solving/storedPuzzleDownload.ts";
import type { Problem } from "./solving/boardSolver.ts";
import { addPairsToBoard, countClashes } from "./solving/solutionLayout.ts";
import type { Clashes, PairLayout } from "./solving/solutionLayout.ts";
import {
  addSolutionToBoard,
  highlightSolution,
  listRuledOutPairs,
  listShownPairs,
} from "./solving/solutionView.ts";
import type { SolutionView } from "./solving/solutionView.ts";
import { shortenTechniqueName } from "./explanations/techniqueExplanations.ts";
import {
  findSolvedByHandEvents,
  rememberHelp,
  rememberSolvedBySite,
} from "./usage/solvedByHand.ts";
import { countEveryUse, countFirstUse } from "./usage/usageEvents.ts";
import { useIsWideScreen } from "./useIsWideScreen.ts";

const correctSoFarMessage = "Everything you have filled in so far is correct.";
const finishedMessage = "It's all correct!";
const alreadyCorrectMessage = "That number is already correct.";

/** The difficulty of the first random puzzle, before the player chooses one. */
const firstDifficulty = difficulties.find(({ name }) => name === "Medium")!;

type HintView = {
  /** The board that the hint was worked out from. */
  board: Board;
  hint: Hint | Mistakes;
  /** Whether the hint began by pointing out mistakes, so it keeps up with the board while the player puts them right. */
  keepsUpWithBoard: boolean;
  /** The part of the hint that was last pressed. */
  highlightedPartIndex: number;
};

type HalfTypedView = HalfTypedNumber & {
  /** The board without the number. Any other change to the board abandons the number. */
  board: Board;
};

/** What is showing around the puzzle, which Undo can bring back or close. */
type OpenViews = {
  solutionView: SolutionView | null;
  wantsPairChoices: boolean;
  hintView: HintView | null;
  clashes: Clashes | null;
};

/** Where the player can fill things in. */
type PuzzleArea = "grid" | "line";

/** A small number that the player has just changed, until they do anything else except change the sign beside it. */
type ChangedOperand = { cellIndex: number; field: OperandField };

/** Something that the player tapped, to see what it is paired with. */
type TappedPlace = { cellIndex: number } | { lineIndex: number };

type PuzzlePageProps = {
  /** Whether the site makes the puzzles, so the player can only fill in the empty cells. */
  isForRandomPuzzles: boolean;
  isHidden: boolean;
  /** What is being worked out in the background, or null if nothing is. */
  workingMessage: string | null;
  onWorkingMessageChange: (workingMessage: string | null) => void;
};

/** A puzzle, with everything for solving it. */
export function PuzzlePage({
  isForRandomPuzzles,
  isHidden,
  workingMessage,
  onWorkingMessageChange,
}: PuzzlePageProps) {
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
  /** The place whose pair is highlighted, until something else needs highlighting. */
  const [tappedPlace, setTappedPlace] = useState<TappedPlace | null>(null);
  const [changedOperand, setChangedOperand] = useState<ChangedOperand | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [undoHistory, setUndoHistory] =
    useState<UndoHistory<OpenViews>>(emptyHistory);
  /** The technique that is being explained, or null if none is. */
  const [openTechnique, setOpenTechnique] = useState<string | null>(null);
  const puzzleElement = useRef<HTMLDivElement>(null);
  const isWideScreen = useIsWideScreen();
  /** The start of the name of everything that gets counted here. */
  const tabName = isForRandomPuzzles ? "new puzzle" : "solver";

  const shownBoard =
    solutionView === null ? board : addSolutionToBoard(solutionView, board);
  const shownPairs =
    solutionView === null ? [] : listShownPairs(solutionView, shownBoard);
  const ruledOutPairs =
    solutionView === null ? [] : listRuledOutPairs(solutionView);
  const numbersToPlace = listNumbersToPlace(shownBoard);
  const highlights = findHighlights();

  const isPuzzleStored = board.givenLine !== null;
  // Undoing can go back to before the puzzle was stored, and then there is nothing to show yet.
  const showsPairChoices = wantsPairChoices && isPuzzleStored;
  const isSolved = solutionView !== null;
  const hasHint = hintView !== null;
  const isChecked = clashes !== null;
  const mistakes =
    hintView !== null && "clashes" in hintView.hint ? hintView.hint : null;
  const shownClashes = mistakes?.clashes ?? clashes;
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
  const openViews = { solutionView, wantsPairChoices, hintView, clashes };
  // Until the puzzle is stored, everything in the line is part of it.
  const givenLine = findGivenLine(board);
  const puzzleLineIndexes = [...givenLine.keys()].filter(
    (lineIndex) => !isPuzzleStored || givenLine[lineIndex] !== null,
  );
  const lockedLineIndexes = isForRandomPuzzles ? puzzleLineIndexes : [];
  const canSolveCell =
    selectedPlace !== null &&
    !(
      "lineIndex" in selectedPlace &&
      lockedLineIndexes.includes(selectedPlace.lineIndex)
    );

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

  useEffect(() => {
    function handlePointerUp({ target }: PointerEvent) {
      // Scrolling the page never gets this far, so it does not lose the player's place.
      if ((target as Element).closest("button, input, a") === null) {
        releaseSelection();
      }
    }
    function handleClick({ target }: MouseEvent) {
      const button = (target as Element).closest("button, a");
      if (button !== null && !button.matches(".operation")) {
        setChangedOperand(null);
      }
    }
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("click", handleClick);
    return () => {
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("click", handleClick);
    };
  }, []);

  // This waits until the player wants a random puzzle, to save their battery.
  const needsFirstPuzzle = isForRandomPuzzles && !isPuzzleStored;
  useEffect(() => {
    if (needsFirstPuzzle && !isHidden) {
      generate(firstDifficulty);
    }
  }, [isHidden]);

  // A hint about mistakes moves on to the next step of the solution as soon as they are all gone.
  const isHintOutOfDate =
    hintView !== null &&
    hintView.board !== board &&
    (mistakes !== null || !isStillOnBoard(hintView.board, board));
  useEffect(() => {
    if (!isHintOutOfDate) {
      return;
    }
    let isOutOfDate = false;
    async function updateHint() {
      const result = await runInBackground("findHint", board);
      if (!isOutOfDate) {
        showHint(result, true);
      }
    }
    updateHint().catch((error: Error) => setMessage(error.message));
    return () => {
      isOutOfDate = true;
    };
  }, [board, hintView]);

  function findHighlights(): Highlights {
    if (solutionView !== null) {
      return highlightSolution(solutionView, shownPairs);
    }
    const tappedPair = findTappedPair(board, tappedPlace);
    if (tappedPair !== undefined) {
      return highlightPairs([tappedPair]);
    }
    if (hintView === null || "clashes" in hintView.hint) {
      return noHighlights;
    }
    const { hint, highlightedPartIndex } = hintView;
    return highlightHint(hint.parts[highlightedPartIndex], board);
  }

  function countUse(name: string) {
    countEveryUse(`${tabName}/${name}`);
  }

  /** Makes a button count each press before doing what it is for. */
  function counted(name: string, action: () => void): () => void {
    return () => {
      countUse(name);
      action();
    };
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
    description?: string,
  ) {
    if (!isWorking) {
      await startTask(task, description);
    }
  }

  async function startTask(
    task: () => Promise<void>,
    description = "Working…",
  ) {
    onWorkingMessageChange(description);
    try {
      await task();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      onWorkingMessageChange(null);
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
      // Answers left from solving it before would rule out every other solution.
      const startingBoard = board.wasSolvedBySite ? clearEntries(board) : board;
      const result = await runInBackground("solve", startingBoard);
      if ("problem" in result) {
        setMessage(result.problem);
      } else {
        rememberSolvedBySite(board);
        await showSolution(result.correctBoard, result.solutions, 0);
        setBoard({ ...result.correctBoard, wasSolvedBySite: true });
        setWantsPairChoices(true);
        rememberOpenViews();
      }
    });
  }

  /** Works out the stages for one solution at a time, because there can be many solutions. */
  async function showSolution(
    correctBoard: Board,
    solutions: PairLayout[][],
    solutionIndex: number,
  ) {
    const stages = await runInBackground(
      "explainSolution",
      correctBoard,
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

  /** Leaves the answers in the puzzle. Undo then goes back to before the player pressed Solve. */
  function closeSolution({ solutions, solutionIndex }: SolutionView) {
    const solvedBoard = addPairsToBoard(board, solutions[solutionIndex]);
    const boardBeforeSolving = undoHistory.steps.at(-1)!.board;
    if (haveSameEntries(boardBeforeSolving, solvedBoard)) {
      // The answers were there already, so there would be nothing left for Undo to change.
      undo();
      setBoard({ ...boardBeforeSolving, wasSolvedBySite: true });
    } else {
      setBoard(solvedBoard);
      setSolutionView(null);
    }
  }

  function partlySolve() {
    closePanels();
    if (isGridFilled) {
      rememberHelp(board);
      setWantsPairChoices(true);
      rememberOpenViews();
    } else {
      setMessage(incompleteGridProblem);
    }
  }

  function generate(difficulty: Difficulty) {
    // The player can change their mind while a puzzle is being found.
    if (isWorking) {
      cancelBackgroundTask();
    }
    closePanels();
    setIsGenerating(true);
    return startTask(async () => {
      const puzzle = await findNewPuzzle(difficulty);
      rememberGrid(puzzle.grid);
      replacePuzzle({
        ...createBoardFromPuzzle(puzzle),
        difficultyName: difficulty.name,
      });
      // The player already has a puzzle, so nothing waits for this.
      downloadStoredPuzzles();
    }, `Finding a puzzle: ${difficulty.name}…`).finally(() =>
      setIsGenerating(false),
    );
  }

  /** Leaves the current puzzle as it was. */
  function cancelGenerating() {
    cancelBackgroundTask();
    setIsGenerating(false);
    onWorkingMessageChange(null);
  }

  function getHint() {
    return runTask(async () => {
      const result = await runInBackground("findHint", board);
      const hasMistakes = "clashes" in result;
      if (hasMistakes) {
        releaseSelection();
      }
      showHint(result, hasMistakes);
    });
  }

  function showHint(
    result: Hint | Mistakes | Problem,
    keepsUpWithBoard: boolean,
  ) {
    if ("problem" in result) {
      setHintView(null);
      setMessage(result.problem);
    } else {
      setHintView({
        board,
        hint: result,
        keepsUpWithBoard,
        highlightedPartIndex: 0,
      });
      setTappedPlace(null);
    }
  }

  /** The colour of a selected cell would hide whether it is wrong. */
  function releaseSelection() {
    setSelectedPlace(null);
    setTappedPlace(null);
    // On an iPhone, pressing a button can leave the cursor in the cell, which would keep its colour.
    if (document.activeElement instanceof HTMLInputElement) {
      document.activeElement.blur();
    }
  }

  function check() {
    releaseSelection();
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
      rememberHelp(board);
      if (typeof result !== "number") {
        setMessage(result.problem);
      } else if (result === findNumber(board, place)) {
        setMessage(alreadyCorrectMessage);
      } else {
        changeBoard(fillInNumber(board, place, result), null);
      }
    });
  }

  function clearTo(clearedBoard: Board) {
    if (!isWorking) {
      replacePuzzle(clearedBoard);
    }
  }

  function loadPuzzle(puzzle: Puzzle, showcasedTechnique?: string) {
    if (!isWorking) {
      const newBoard = createBoardFromPuzzle(puzzle);
      replacePuzzle({ ...newBoard, showcasedTechnique });
    }
  }

  function replacePuzzle(newBoard: Board) {
    // There is nothing to go back to before the first random puzzle.
    if (!needsFirstPuzzle) {
      rememberBoardBefore(newBoard, null, openViews);
    }
    closePanels();
    setWantsPairChoices(false);
    setSelectedPlace(null);
    setTappedPlace(null);
    setBoard(newBoard);
  }

  /** Lets the player undo a change, unless it leaves everything as it was. */
  function rememberBoardBefore(
    changedBoard: Board,
    edit: string | null,
    views: OpenViews | null,
  ) {
    if (!haveSameEntries(board, changedBoard)) {
      setUndoHistory((history) => recordStep(history, { board, views }, edit));
    }
  }

  /** Lets the player undo opening something that leaves the board as it was. */
  function rememberOpenViews() {
    setUndoHistory((history) =>
      recordStep(history, { board, views: openViews }, null),
    );
  }

  function undo() {
    const lastStep = takeLastStep(undoHistory, board);
    if (isWorking || lastStep === null) {
      return;
    }
    const { board: earlierBoard, views } = lastStep.step;
    setUndoHistory(lastStep.history);
    showBoard(earlierBoard);
    if (views !== null) {
      setMessage(null);
      setSolutionView(views.solutionView);
      setWantsPairChoices(views.wantsPairChoices);
      setHintView(views.hintView);
      setClashes(views.clashes);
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
      "grid",
    );
    rememberChangedOperand(cellIndex, field);
  }

  function deleteFromGrid<Field extends CellField>(
    cellIndex: number,
    field: Field,
    value: CellEntries[Field] | null,
  ) {
    showAfterDeleting(
      changeCell(board, cellIndex, (cell) =>
        deleteFromCell(cell, field, value),
      ),
      `${field} ${cellIndex}`,
      "grid",
    );
    if (value === null) {
      setChangedOperand(null);
    } else {
      rememberChangedOperand(cellIndex, field);
    }
  }

  function rememberChangedOperand(cellIndex: number, field: CellField) {
    setChangedOperand(isOperand(field) ? { cellIndex, field } : null);
  }

  function typeInLine(lineIndex: number, value: number) {
    const place = `line ${lineIndex}`;
    if (fitsBetweenNeighbours(board, lineIndex, value)) {
      showAfterTyping(changeLine(board, lineIndex, value), place, "line");
    } else {
      showHalfTypedNumber({ lineIndex, number: value }, `typing in ${place}`);
    }
  }

  function deleteFromLine(lineIndex: number, value: number | null) {
    const place = `line ${lineIndex}`;
    if (value === null || fitsBetweenNeighbours(board, lineIndex, value)) {
      showAfterDeleting(changeLine(board, lineIndex, value), place, "line");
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
    if (
      hintView !== null &&
      !hintView.keepsUpWithBoard &&
      !isStillOnBoard(hintView.board, changedBoard)
    ) {
      setHintView(null);
    }
  }

  /** The edit's name says where it is, so that typing and deleting in one place are separate steps. */
  function changeBoard(changedBoard: Board, edit: string | null) {
    rememberBoardBefore(changedBoard, edit, null);
    showBoard(changedBoard);
  }

  /** Changes the board because of what the player entered, and not because they asked the site to do it. */
  function changeByHand(
    changedBoard: Board,
    edit: string | null,
    area: PuzzleArea,
  ) {
    if (!haveSameEntries(board, changedBoard)) {
      countFirstUse(`${tabName}/${area}`);
      countIfSolvedByHand(changedBoard);
    }
    changeBoard(changedBoard, edit);
  }

  async function countIfSolvedByHand(changedBoard: Board) {
    try {
      const names = await findSolvedByHandEvents(changedBoard);
      names.forEach(countEveryUse);
    } catch {
      // This is only for counting, so the player does not need to know that it went wrong.
    }
  }

  function showAfterTyping(
    changedBoard: Board,
    place: string,
    area: PuzzleArea,
  ) {
    changeByHand(changedBoard, `typing in ${place}`, area);
  }

  function showAfterDeleting(
    changedBoard: Board,
    place: string,
    area: PuzzleArea,
  ) {
    changeByHand(changedBoard, `deleting from ${place}`, area);
  }

  function changeSign(cellIndex: number, operation: Operation | null) {
    const changedBoard = changeCell(board, cellIndex, (cell) =>
      changedOperand?.cellIndex === cellIndex
        ? changeOperationAndOtherOperand(cell, operation, changedOperand.field)
        : changeOperation(cell, operation),
    );
    changeByHand(changedBoard, null, "grid");
  }

  /** Opens a step, or closes it if it is already open. The finished solution has nothing to open. */
  function pressStep(stepIndex: number) {
    if (solutionView === null) {
      return;
    }
    const { stages, stageIndex } = solutionView;
    const canOpen = stepIndex < stages.length && stepIndex !== stageIndex;
    if (canOpen) {
      countUse("solution/step");
    }
    setSolutionView({
      ...solutionView,
      stageIndex: canOpen ? stepIndex : null,
      highlightedStepIndex: stepIndex,
      tappedPair: null,
    });
  }

  function selectCell(cellIndex: number, field: CellField) {
    setUndoHistory(finishEdit);
    setSelectedPlace(isOperand(field) ? { cellIndex, field } : null);
    const isStillChanging =
      changedOperand?.cellIndex === cellIndex &&
      (field === "operation" || field === changedOperand.field);
    if (!isStillChanging) {
      setChangedOperand(null);
    }
    setTappedPlace({ cellIndex });
    highlightTappedCell(cellIndex);
  }

  function selectLineNumber(lineIndex: number) {
    setUndoHistory(finishEdit);
    setSelectedPlace({ lineIndex });
    setChangedOperand(null);
    setTappedPlace({ lineIndex });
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
      countUse("partial solution");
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

  const difficultyMenu = isForRandomPuzzles && (
    <DifficultyMenu
      difficultyName={board.difficultyName ?? firstDifficulty.name}
      onChoose={(difficulty) => {
        countUse(`controls/difficulty/${difficulty.name}`);
        generate(difficulty);
      }}
    />
  );
  // A hint or a solution takes the place of the buttons until it is closed.
  const showsButtons = !hasHint && !isSolved;
  const puzzleActions = showsButtons && (
    <PuzzleActions
      showsEveryOption={isWideScreen}
      canCheck={isGridFilled && !isSolved && !board.wasSolvedBySite}
      canUndo={takeLastStep(undoHistory, board) !== null}
      canGetHint={isPuzzleStored && !isSolved && !board.wasSolvedBySite}
      canSolve={isPuzzleStored && !isSolved}
      canPartlySolve={!showsPairChoices}
      canSolveCell={canSolveCell}
      isFinished={isPuzzleStored && isFinished(board)}
      onCheck={counted("controls/check", check)}
      onUndo={counted("controls/undo", undo)}
      onGetHint={counted("controls/hint", getHint)}
      onSolve={counted("controls/solve puzzle", solve)}
      onPartialSolve={counted("controls/partial solve", partlySolve)}
      onSolveCell={counted("controls/solve cell", () =>
        solveCell(selectedPlace!),
      )}
      canClearToPuzzle={isPuzzleStored}
      canClearEverything={!isForRandomPuzzles}
      onClearToPuzzle={counted("controls/clear to base puzzle", () =>
        clearTo(clearEntries(board)),
      )}
      onClearEverything={counted("controls/clear everything", () =>
        clearTo(createEmptyBoard()),
      )}
    />
  );

  return (
    <div hidden={isHidden}>
      {import.meta.env.DEV && isForRandomPuzzles && (
        <DevToolbar onChoose={loadPuzzle} />
      )}
      <main>
        {!isWideScreen && difficultyMenu}
        <div class="puzzle" ref={puzzleElement}>
          <Grid
            shownBoard={shownBoard}
            highlights={highlights}
            selectedPlace={isSolved ? null : selectedPlace}
            clashes={shownClashes}
            isPuzzleStored={isPuzzleStored}
            isPuzzleLocked={isForRandomPuzzles}
            isReadOnly={isReadOnly}
            onType={typeInGrid}
            onDelete={deleteFromGrid}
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
            clashes={shownClashes}
            isReadOnly={isReadOnly || needsFirstPuzzle}
            puzzleIndexes={puzzleLineIndexes}
            lockedIndexes={lockedLineIndexes}
            crossedOutIndexes={findUsedGivenIndexes(shownBoard)}
            onType={typeInLine}
            onDelete={deleteFromLine}
            onSelect={selectLineNumber}
            onLeave={() => setHalfTypedView(null)}
          />
          {numbersToPlace.length > 0 && (
            <p class="still-to-place">
              {`Still to place: ${numbersToPlace.join(", ")}`}
            </p>
          )}
          {!isWideScreen && puzzleActions}
        </div>

        {showsPairChoices && (
          <PairChoicesTable
            rows={listPairChoices(shownBoard, ruledOutPairs)}
            highlights={highlights}
            onTap={tapPairChoice}
          />
        )}
        <div class="side">
          {isWideScreen && showsButtons && difficultyMenu}
          {isWideScreen && puzzleActions}
          {isWorking && !isSolved && (
            <p class="panel working">
              <span class="spinner" />
              {workingMessage}
              {isGenerating && (
                <CloseButton
                  label="Cancel"
                  onClick={counted(
                    "controls/cancel puzzle search",
                    cancelGenerating,
                  )}
                />
              )}
            </p>
          )}
          {!isPuzzleStored && !isWorking && !isForRandomPuzzles && (
            <StorePuzzlePanel
              problem={message}
              checkResult={checkResult}
              onStore={counted("controls/store puzzle", storePuzzle)}
            />
          )}
          {(isPuzzleStored || isForRandomPuzzles) && message !== null && (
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
              onClose={() => setHintView(null)}
              onPressPart={(highlightedPartIndex) => {
                if (highlightedPartIndex !== hintView.highlightedPartIndex) {
                  countUse("hints/step");
                }
                setHintView({ ...hintView, highlightedPartIndex });
                setTappedPlace(null);
              }}
            />
          )}
          {solutionView !== null && (
            <StepsPanel
              onClose={() => closeSolution(solutionView)}
              stages={solutionView.stages}
              openStageIndex={solutionView.stageIndex}
              highlightedStepIndex={solutionView.highlightedStepIndex}
              solutionCount={solutionView.solutions.length}
              solutionIndex={solutionView.solutionIndex}
              onPressStep={pressStep}
              onOpenTechnique={(name) => {
                countUse(`solution/technique/${shortenTechniqueName(name)}`);
                setOpenTechnique(name);
              }}
              onSelectSolution={(solutionIndex) => {
                const isNext = solutionIndex > solutionView.solutionIndex;
                countUse(isNext ? "solution/next" : "solution/previous");
                runTaskBesidePanels(() =>
                  showSolution(board, solutionView.solutions, solutionIndex),
                );
              }}
            />
          )}
        </div>
      </main>
      {openTechnique !== null && (
        <TechniqueModal
          techniqueName={openTechnique}
          onClose={() => setOpenTechnique(null)}
        />
      )}
    </div>
  );
}

function isOperand(field: CellField): field is OperandField {
  return field === "firstOperand" || field === "secondOperand";
}

/** Finds the pair that the player tapped, if they have found both of its numbers. */
function findTappedPair(
  board: Board,
  tappedPlace: TappedPlace | null,
): PairLayout | undefined {
  if (tappedPlace === null) {
    return undefined;
  }
  return layOutPlacedPairs(board).find((pair) =>
    "lineIndex" in tappedPlace
      ? pair.lineIndexes.includes(tappedPlace.lineIndex)
      : pair.sumCell === tappedPlace.cellIndex ||
        pair.productCell === tappedPlace.cellIndex,
  );
}
