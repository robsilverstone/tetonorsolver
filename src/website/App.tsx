import { useState } from "preact/hooks";
import { HowToPlayModal } from "./components/HowToPlayModal.tsx";
import { Icon } from "./components/Icon.tsx";
import { PuzzlePage } from "./PuzzlePage.tsx";
import { countEveryUse } from "./usage/usageEvents.ts";

const modes = ["New puzzle", "Solver"] as const;

type Mode = (typeof modes)[number];

export function App() {
  const [currentMode, setCurrentMode] = useState<Mode>("New puzzle");
  /** What is being worked out in the background, or null if nothing is. Both modes share one background worker. */
  const [workingMessage, setWorkingMessage] = useState<string | null>(null);
  const [showsHowToPlay, setShowsHowToPlay] = useState(false);

  function chooseMode(mode: Mode) {
    if (mode !== currentMode) {
      countEveryUse(`header/${mode}`);
      setCurrentMode(mode);
    }
  }

  function openHowToPlay() {
    countEveryUse("header/How to play");
    setShowsHowToPlay(true);
  }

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
              onClick={() => chooseMode(mode)}
            >
              {mode}
            </button>
          ))}
        </nav>
        <button
          type="button"
          class="help-button"
          aria-label="How to play"
          onClick={openHowToPlay}
        >
          <span class="help-button-words">How to play</span>
          <Icon name="help" />
        </button>
      </header>
      {modes.map((mode) => (
        <PuzzlePage
          key={mode}
          isForRandomPuzzles={mode === "New puzzle"}
          isHidden={mode !== currentMode}
          workingMessage={workingMessage}
          onWorkingMessageChange={setWorkingMessage}
        />
      ))}
      {showsHowToPlay && (
        <HowToPlayModal onClose={() => setShowsHowToPlay(false)} />
      )}
    </>
  );
}
