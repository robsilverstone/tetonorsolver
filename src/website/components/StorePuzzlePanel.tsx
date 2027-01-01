type StorePuzzlePanelProps = {
  /** Why the puzzle could not be stored, if the player has tried. */
  problem: string | null;
  /** What checking the puzzle found, if there is nothing wrong. */
  checkResult: string | null;
  onStore: () => void;
};

/** Asks for the puzzle itself, before the player adds anything of their own. */
export function StorePuzzlePanel({
  problem,
  checkResult,
  onStore,
}: StorePuzzlePanelProps) {
  return (
    <section class="panel store-panel" aria-label="Enter your puzzle">
      <div class="store-prompt">
        <p>
          Enter the puzzle's grid and bottom strip numbers, then store it to
          start solving.
        </p>
        <button type="button" class="main-button" onClick={onStore}>
          Store puzzle
        </button>
      </div>
      <p class="two-row-note">
        When you're entering numbers into the bottom strip, the 9th cell of the
        bottom strip from your puzzle goes in the 1st cell of the second row
        here.
      </p>
      {problem !== null && (
        <p class="store-problem" role="alert">
          {problem}
        </p>
      )}
      {checkResult !== null && (
        <p class="store-check-result" role="status">
          {checkResult}
        </p>
      )}
    </section>
  );
}
