import { useState } from "preact/hooks";
import type { Puzzle } from "../../puzzle/puzzle.ts";
import { explanationPuzzles, techniquePuzzles } from "./devPuzzles.ts";
import type { DevPuzzle } from "./devPuzzles.ts";

type DevToolbarProps = {
  onChoose: (puzzle: Puzzle, showcasedTechnique?: string) => void;
};

type PuzzleButtonProps = {
  puzzle: DevPuzzle;
  note?: string;
  onClick: () => void;
};

// These are not in the stylesheet, because that is part of the finished site.
const headingStyle = {
  margin: "0.5rem 0 0.25rem",
  color: "white",
  fontSize: "0.8rem",
};
const toolbarStyle = {
  padding: "0.5rem 0.75rem",
  background: "var(--main)",
};
/** The button sits near the right of the header, beside the How to play button, or just below it on a small screen, where the header is full. */
const toggleStyles = `
  .dev-toggle {
    position: absolute;
    top: 0.5rem;
    right: 9.75rem;
    min-height: 0;
    height: 2rem;
    font-size: 0.8rem;
  }
  @media (max-width: 33rem) {
    .dev-toggle {
      top: 3.75rem;
      right: 0.75rem;
    }
  }
`;
const rowStyle = { display: "flex", flexWrap: "wrap", gap: "0.25rem" };
const buttonStyle = {
  flex: "none",
  minHeight: "0",
  padding: "0.1rem 0.4rem",
  fontSize: "0.75rem",
};

/** Loads a puzzle for each thing worth reviewing. This is only part of the site while developing it. */
export function DevToolbar({ onChoose }: DevToolbarProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <style>{toggleStyles}</style>
      <button
        type="button"
        class="dev-toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        Dev {isOpen ? "▴" : "▾"}
      </button>
      {isOpen && <PuzzleList onChoose={onChoose} />}
    </>
  );
}

function PuzzleList({ onChoose }: DevToolbarProps) {
  const levels = [...new Set(techniquePuzzles.map(({ level }) => level))];
  return (
    <div style={toolbarStyle}>
      <p style={headingStyle}>Kinds of explanation, and the step to look at</p>
      <div style={rowStyle}>
        {explanationPuzzles.map((puzzle) => (
          <PuzzleButton
            key={puzzle.name}
            puzzle={puzzle}
            onClick={() => onChoose(puzzle)}
          />
        ))}
      </div>
      <p style={headingStyle}>
        Techniques in order of difficulty, and the step to look at. With a *,
        the site would have found something easier.
      </p>
      {levels.map((level) => (
        <TechniqueRow key={level} level={level} onChoose={onChoose} />
      ))}
    </div>
  );
}

function TechniqueRow({
  level,
  onChoose,
}: DevToolbarProps & { level: number }) {
  const puzzles = techniquePuzzles.filter((puzzle) => puzzle.level === level);
  return (
    <>
      <p style={headingStyle}>Level {level}</p>
      <div style={rowStyle}>
        {puzzles.map((puzzle) => (
          <PuzzleButton
            key={puzzle.name}
            puzzle={puzzle}
            note={puzzle.isShowcased ? "*" : ""}
            onClick={() =>
              onChoose(puzzle, puzzle.isShowcased ? puzzle.name : undefined)
            }
          />
        ))}
      </div>
    </>
  );
}

function PuzzleButton({ puzzle, note = "", onClick }: PuzzleButtonProps) {
  return (
    <button type="button" style={buttonStyle} onClick={onClick}>
      {puzzle.name}
      {note} (step {puzzle.step})
    </button>
  );
}
