import { useState } from "preact/hooks";
import { PuzzlePage } from "./PuzzlePage.tsx";

const modes = ["Solver", "Random puzzle"] as const;

type Mode = (typeof modes)[number];

export function App() {
  const [currentMode, setCurrentMode] = useState<Mode>("Solver");
  /** What is being worked out in the background, or null if nothing is. Both modes share one background worker. */
  const [workingMessage, setWorkingMessage] = useState<string | null>(null);

  // Both puzzles stay on the page, so that changing modes never loses anything.
  return (
    <>
      <header>
        <h1>Tetonor</h1>
        <nav class="modes">
          {modes.map((mode) => (
            <button
              key={mode}
              type="button"
              class="mode"
              aria-current={mode === currentMode}
              disabled={workingMessage !== null && mode !== currentMode}
              onClick={() => setCurrentMode(mode)}
            >
              {mode}
            </button>
          ))}
        </nav>
      </header>
      {modes.map((mode) => (
        <PuzzlePage
          key={mode}
          isForRandomPuzzles={mode === "Random puzzle"}
          isHidden={mode !== currentMode}
          workingMessage={workingMessage}
          onWorkingMessageChange={setWorkingMessage}
        />
      ))}
    </>
  );
}
