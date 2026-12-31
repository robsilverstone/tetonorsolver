import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { difficulties } from "../../puzzle/difficulty.ts";
import type { Difficulty } from "../../puzzle/difficulty.ts";

type GenerateMenuProps = {
  onGenerate: (difficulty: Difficulty) => void;
};

/** A button that opens a list of difficulties. Choosing one asks for a new puzzle. */
export function GenerateMenu({ onGenerate }: GenerateMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuElement = useRef<HTMLDivElement>(null);
  const mainButton = useRef<HTMLButtonElement>(null);

  // An ordinary effect would only start listening a moment after the list opens.
  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    function closeIfOutside({ target }: PointerEvent) {
      if (!menuElement.current!.contains(target as Node)) {
        setIsOpen(false);
      }
    }
    function closeOnEscape({ key }: KeyboardEvent) {
      if (key === "Escape") {
        setIsOpen(false);
        mainButton.current!.focus();
      }
    }
    // Safari does not focus a button that is clicked, so the menu itself would never hear about the key.
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeIfOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeIfOutside);
    };
  }, [isOpen]);

  function choose(difficulty: Difficulty) {
    setIsOpen(false);
    onGenerate(difficulty);
  }

  return (
    <div class="generate-menu" ref={menuElement}>
      <button
        type="button"
        ref={mainButton}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        Generate random puzzle
      </button>
      {isOpen && (
        <div class="difficulties" role="group" aria-label="Difficulty">
          {difficulties.map((difficulty) => (
            <button
              key={difficulty.name}
              type="button"
              onClick={() => choose(difficulty)}
            >
              {difficulty.name}
              {difficulty.isSlowToFind && (
                <span class="slow-note">Can take a while to find</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
