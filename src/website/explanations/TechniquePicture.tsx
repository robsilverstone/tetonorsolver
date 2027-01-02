import { findPartnerNumber } from "../../logic/techniques/technique.ts";
import { findPartnerOperation } from "../board/pairChoices.ts";
import { CrossingOut } from "../components/Line.tsx";
import { ChoiceContents } from "../components/PairChoicesTable.tsx";
import type {
  Picture,
  PicturedEntry,
  PicturedPartner,
} from "./techniqueExplanations.ts";

/** Each state has a mark or a line through it as well as a colour, for anyone who cannot tell the colours apart. */
const markByState: Record<PicturedPartner["state"], string> = {
  possible: "",
  tried: " ?",
  right: " ✓",
  wrong: "",
};

const wordsByState: Record<PicturedPartner["state"], string> = {
  possible: "is possible",
  tried: "is being tried",
  right: "is right",
  wrong: "is wrong",
};

/** Draws part of the grid or the line, in the same style as the puzzle itself. */
export function TechniquePicture({ picture }: { picture: Picture }) {
  if (picture.kind === "heading") {
    return <p class="picture-heading">{picture.text}</p>;
  }
  if (picture.kind === "row") {
    const { gridNumber, partners } = picture;
    return (
      <div
        class="picture-row"
        role="img"
        aria-label={describeRow(gridNumber, partners)}
      >
        <span class="picture-grid-number">{gridNumber}</span>
        {partners.map(({ pair, state }) => {
          const partnerNumber = findPartnerNumber(gridNumber, pair);
          return (
            <span key={partnerNumber} class={`choice ${state}`}>
              <ChoiceContents
                heading={`${partnerNumber}${markByState[state]}`}
                pair={pair}
                operation={findPartnerOperation(pair, gridNumber)}
              />
              {state === "wrong" && <CrossingOut />}
            </span>
          );
        })}
      </div>
    );
  }
  if (picture.kind === "grid") {
    return (
      <div class="grid picture-grid">
        {picture.numbers.map((number) => (
          <div key={number} class="cell">
            {number}
            <div class="choice-calculation">
              <span />
              <span />
              <span />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (picture.kind === "gridNumbers") {
    return (
      <div class="picture-row grid-numbers-only">
        {picture.numbers.map((number) => (
          <span key={number} class="picture-grid-number">
            {number}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div
      class="picture-line"
      role="img"
      aria-label={describeLine(picture.entries)}
    >
      <span class="picture-entry">…</span>
      {picture.entries.map(({ number, state }, index) => (
        <span key={index} class={`picture-entry ${state}`}>
          {number}
          {state === "used" && <CrossingOut />}
        </span>
      ))}
      <span class="picture-entry">…</span>
    </div>
  );
}

function describeRow(gridNumber: number, partners: PicturedPartner[]): string {
  const descriptions = partners.map(
    ({ pair, state }) =>
      `${gridNumber} with ${findPartnerNumber(gridNumber, pair)} ` +
      `(${pair.smaller} and ${pair.larger}) ${wordsByState[state]}`,
  );
  return `${descriptions.join(". ")}.`;
}

function describeLine(entries: PicturedEntry[]): string {
  const descriptions = entries.map(({ number, state }) => {
    const name = number === null ? "blank" : String(number);
    return state === "used" ? `${name} (used)` : name;
  });
  return `Part of the bottom strip: ${descriptions.join(", ")}`;
}
