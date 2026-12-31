import { difficulties } from "../../puzzle/difficulty.ts";
import type { Difficulty } from "../../puzzle/difficulty.ts";
import { Icon } from "./Icon.tsx";
import { Menu } from "./Menu.tsx";

type DifficultyMenuProps = {
  /** The difficulty of the puzzle that is showing. */
  difficultyName: string;
  onChoose: (difficulty: Difficulty) => void;
};

/** Choosing a difficulty asks for a new puzzle, even if it is the same difficulty as before. */
export function DifficultyMenu({
  difficultyName,
  onChoose,
}: DifficultyMenuProps) {
  return (
    <Menu
      buttonContents={
        <>
          {difficultyName}
          <Icon name="open" />
        </>
      }
      buttonLabel={`Difficulty: ${difficultyName}`}
      label="Generate random puzzle"
      className="difficulty-menu"
    >
      {difficulties.map((difficulty) => (
        <button
          key={difficulty.name}
          type="button"
          onClick={() => onChoose(difficulty)}
        >
          {difficulty.name}
          {difficulty.isSlowToFind && (
            <span class="menu-note">Can take a while to find</span>
          )}
        </button>
      ))}
    </Menu>
  );
}
