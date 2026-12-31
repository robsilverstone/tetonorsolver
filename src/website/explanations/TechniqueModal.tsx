import { useLayoutEffect, useRef } from "preact/hooks";
import {
  shortenTechniqueName,
  techniqueExplanations,
} from "./techniqueExplanations.ts";
import type { Example, IllustratedText } from "./techniqueExplanations.ts";
import { TechniquePicture } from "./TechniquePicture.tsx";

type TechniqueModalProps = {
  techniqueName: string;
  onClose: () => void;
};

const HEADING_ID = "technique-name";

/** Explains a technique, in front of everything else. */
export function TechniqueModal({
  techniqueName,
  onClose,
}: TechniqueModalProps) {
  const { title, idea, examples } = techniqueExplanations[techniqueName];
  const closeButton = useRef<HTMLButtonElement>(null);

  // An ordinary effect would only start listening a moment after the modal opens.
  useLayoutEffect(() => {
    const focusedBefore = document.activeElement as HTMLElement | null;
    // Scrolling to the button would hide the start of a long explanation.
    closeButton.current!.focus({ preventScroll: true });
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
      // The button is the only thing in here to move to, and nothing behind the modal can be used yet.
      if (event.key === "Tab") {
        event.preventDefault();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      focusedBefore?.focus();
    };
  }, []);

  return (
    <div class="modal-layer">
      <div class="modal-backdrop" onClick={onClose} />
      <section
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={HEADING_ID}
      >
        <h2 id={HEADING_ID}>{title ?? shortenTechniqueName(techniqueName)}</h2>
        {idea.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        {examples.map((example) => (
          <TechniqueExample key={example.situation.text} {...example} />
        ))}
        <div class="modal-footer">
          <button type="button" ref={closeButton} onClick={onClose}>
            Close
          </button>
        </div>
      </section>
    </div>
  );
}

function TechniqueExample({
  heading = "Example",
  introduction = [],
  situation,
  steps,
}: Example) {
  return (
    <>
      <h3>{heading}</h3>
      {introduction.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <h4>Situation</h4>
      <TextWithPictures {...situation} />
      <h4>Deductions</h4>
      <ol>
        {steps.map((step) => (
          <li key={step.text}>
            <TextWithPictures {...step} />
          </li>
        ))}
      </ol>
    </>
  );
}

function TextWithPictures({ text, pictures }: IllustratedText) {
  return (
    <>
      {text}
      {pictures.map((picture, pictureIndex) => (
        <TechniquePicture key={pictureIndex} picture={picture} />
      ))}
    </>
  );
}
