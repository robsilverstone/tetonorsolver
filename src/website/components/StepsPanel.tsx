import { useEffect, useRef } from "preact/hooks";
import { ChoiceContents } from "./PairChoicesTable.tsx";
import { PanelHeader } from "./PanelHeader.tsx";
import type { Explanation, SolutionStage } from "../solving/solutionPath.ts";
import { shortenTechniqueName } from "../explanations/techniqueExplanations.ts";

type StepsPanelProps = {
  stages: SolutionStage[];
  /** This is null when the finished solution is showing. */
  openStageIndex: number | null;
  /** The finished solution comes after every stage. */
  highlightedStepIndex: number;
  solutionCount: number;
  solutionIndex: number;
  onPressStep: (stepIndex: number) => void;
  onSelectSolution: (solutionIndex: number) => void;
  onOpenTechnique: (techniqueName: string) => void;
  onClose: () => void;
};

/** The line under each step, in pixels. */
const DIVIDER_HEIGHT = 1;

export function StepsPanel(props: StepsPanelProps) {
  const {
    stages,
    openStageIndex,
    highlightedStepIndex,
    solutionCount,
    solutionIndex,
    onPressStep,
    onSelectSolution,
    onOpenTechnique,
    onClose,
  } = props;
  const list = useRef<HTMLOListElement>(null);

  // Only one step is open at a time, so the list moves when another one is opened.
  useEffect(() => {
    const openStep = list.current?.querySelector<HTMLElement>(
      '[aria-expanded="true"]',
    );
    if (openStageIndex !== null && list.current && openStep) {
      // On a zoomed page, positions get rounded, and the line under the step before would peep out at the top.
      list.current.scrollTop = openStep.offsetTop + DIVIDER_HEIGHT;
    }
  }, [openStageIndex]);

  const findStepClass = (stepIndex: number) =>
    stepIndex === highlightedStepIndex ? "step highlighted" : "step";

  return (
    <section class="panel steps-panel" aria-label="Solution">
      <PanelHeader title="Solution" onClose={onClose} />
      {solutionCount > 1 && (
        <div class="solution-switcher">
          <button
            type="button"
            disabled={solutionIndex === 0}
            onClick={() => onSelectSolution(solutionIndex - 1)}
          >
            Previous
          </button>
          <span>
            Solution {solutionIndex + 1} of {solutionCount}
          </span>
          <button
            type="button"
            disabled={solutionIndex === solutionCount - 1}
            onClick={() => onSelectSolution(solutionIndex + 1)}
          >
            Next
          </button>
        </div>
      )}
      <ol class="steps" ref={list}>
        {stages.map(({ title, explanation }, stageIndex) => (
          <li key={stageIndex}>
            <button
              type="button"
              class={findStepClass(stageIndex)}
              aria-expanded={stageIndex === openStageIndex}
              onClick={() => onPressStep(stageIndex)}
            >
              <strong>
                {stageIndex + 1}. {title}
              </strong>
            </button>
            {stageIndex === openStageIndex && (
              <StepExplanation
                explanation={explanation}
                onOpenTechnique={onOpenTechnique}
              />
            )}
          </li>
        ))}
        <li>
          <button
            type="button"
            class={findStepClass(stages.length)}
            onClick={() => onPressStep(stages.length)}
          >
            <strong>Finished solution</strong>
          </button>
        </li>
      </ol>
    </section>
  );
}

type StepExplanationProps = {
  explanation: Explanation;
  onOpenTechnique: (techniqueName: string) => void;
};

function StepExplanation({
  explanation: { text, techniques, focus, options, answers, lineNotes },
  onOpenTechnique,
}: StepExplanationProps) {
  const firstMention = text.findIndex((line) => line.includes(focus));
  return (
    <div class="explanation">
      {text.map((line, lineIndex) => (
        <p key={lineIndex}>
          {lineIndex === firstMention ? emphasise(line, focus) : line}
        </p>
      ))}
      <TechniquesUsed names={techniques} onOpen={onOpenTechnique} />
      <div class="choices">
        {options.map(({ heading, pair, operation, state }) => (
          <span
            key={`${pair.smaller} ${pair.larger}`}
            class={`choice ${state}`}
          >
            <ChoiceContents
              heading={heading}
              pair={pair}
              operation={operation}
            />
          </span>
        ))}
      </div>
      {answers.map(({ question, answer, techniques }) => (
        <div key={question} class="answer">
          <h3>{question}</h3>
          {answer.map((line, lineIndex) => (
            <p key={lineIndex}>{line}</p>
          ))}
          <TechniquesUsed names={techniques} onOpen={onOpenTechnique} />
        </div>
      ))}
      {lineNotes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

type TechniquesUsedProps = {
  names: string[];
  onOpen: (name: string) => void;
};

function TechniquesUsed({ names, onOpen }: TechniquesUsedProps) {
  if (names.length === 0) {
    return null;
  }
  if (names.length === 1) {
    return (
      <p class="techniques-used">
        Technique used: <TechniqueLink name={names[0]} onOpen={onOpen} />
      </p>
    );
  }
  return (
    <div class="techniques-used">
      Techniques used:
      <ul>
        {names.map((name) => (
          <li key={name}>
            <TechniqueLink name={name} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </div>
  );
}

type TechniqueLinkProps = {
  name: string;
  onOpen: (name: string) => void;
};

/** Pressing this explains the technique. A long name can wrap in the middle of a line, which a button cannot do. */
function TechniqueLink({ name, onOpen }: TechniqueLinkProps) {
  return (
    <a
      href="#"
      class="technique-name"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.preventDefault();
        onOpen(name);
      }}
    >
      {shortenTechniqueName(name)}
    </a>
  );
}

function emphasise(line: string, words: string) {
  const start = line.indexOf(words);
  return (
    <>
      {line.slice(0, start)}
      <strong>{words}</strong>
      {line.slice(start + words.length)}
    </>
  );
}
