import { Modal } from "../components/Modal.tsx";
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

/** Explains a technique, in front of everything else. */
export function TechniqueModal({
  techniqueName,
  onClose,
}: TechniqueModalProps) {
  const { title, idea, examples } = techniqueExplanations[techniqueName];
  return (
    <Modal
      title={title ?? shortenTechniqueName(techniqueName)}
      onClose={onClose}
    >
      {idea.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {examples.map((example) => (
        <TechniqueExample key={example.heading} {...example} />
      ))}
    </Modal>
  );
}

function TechniqueExample({
  heading = "Example",
  introduction = [],
  situation,
  steps,
}: Example) {
  const situationParts = Array.isArray(situation) ? situation : [situation];
  return (
    <>
      <h3>{heading}</h3>
      {introduction.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <h4>Situation</h4>
      {situationParts.map((part) => (
        <div key={part.text} class="situation-part">
          <TextWithPictures {...part} />
        </div>
      ))}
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
