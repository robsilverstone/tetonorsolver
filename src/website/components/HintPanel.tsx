import type { Hint, Mistakes } from "../solving/hintWriter.ts";
import { PanelHeader } from "./PanelHeader.tsx";

type HintPanelProps = {
  hint: Hint | Mistakes;
  /** The part of the hint that the puzzle is showing. */
  highlightedPartIndex: number;
  onPressPart: (partIndex: number) => void;
  onClose: () => void;
};

export function HintPanel(props: HintPanelProps) {
  const { hint, highlightedPartIndex, onPressPart, onClose } = props;
  if ("clashes" in hint || hint.parts.length === 1) {
    const text = "clashes" in hint ? hint.message : hint.parts[0].question;
    return (
      <section class="panel hint-panel" aria-label="Hint" aria-live="polite">
        <PanelHeader title="Hint" onClose={onClose} />
        <p class="hint-question">{text}</p>
      </section>
    );
  }
  const { introduction, parts } = hint;
  const findPartClass = (partIndex: number) =>
    partIndex === highlightedPartIndex ? "step highlighted" : "step";
  return (
    <section
      class="panel steps-panel hint-panel"
      aria-label="Hint"
      aria-live="polite"
    >
      <PanelHeader title="Hint" onClose={onClose} />
      <p class="hint-introduction">{introduction}</p>
      <ol class="steps">
        {parts.map(({ question }, partIndex) => (
          <li key={partIndex}>
            <button
              type="button"
              class={findPartClass(partIndex)}
              aria-pressed={partIndex === highlightedPartIndex}
              onClick={() => onPressPart(partIndex)}
            >
              {question}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
