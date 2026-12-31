import type { Hint } from "../solving/hintWriter.ts";

type HintPanelProps = {
  hint: Hint;
  /** The part of the hint that the puzzle is showing. */
  highlightedPartIndex: number;
  onPressPart: (partIndex: number) => void;
};

export function HintPanel(props: HintPanelProps) {
  const { hint, highlightedPartIndex, onPressPart } = props;
  const { introduction, parts } = hint;
  if (parts.length === 1) {
    return (
      <section class="panel hint-panel" aria-label="Hint" aria-live="polite">
        <p>{parts[0].question}</p>
      </section>
    );
  }
  const findPartClass = (partIndex: number) =>
    partIndex === highlightedPartIndex ? "step highlighted" : "step";
  return (
    <section
      class="panel steps-panel hint-panel"
      aria-label="Hint"
      aria-live="polite"
    >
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
