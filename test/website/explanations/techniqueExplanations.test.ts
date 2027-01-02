import assert from "node:assert/strict";
import { test } from "node:test";
import { difficultyTable } from "../../../src/logic/techniques/allTechniques.ts";
import {
  shortenTechniqueName,
  techniqueExplanations,
} from "../../../src/website/explanations/techniqueExplanations.ts";
import type {
  Example,
  IllustratedText,
  TechniqueExplanation,
} from "../../../src/website/explanations/techniqueExplanations.ts";

const LONGEST_SENTENCE = 25;

const everyExplanation = Object.entries(techniqueExplanations);

const everyExample = everyExplanation.flatMap(([name, { examples }]) =>
  examples.map((example): [string, Example] => [
    `${name}, ${example.heading ?? "only example"}`,
    example,
  ]),
);

function listSituationParts({ situation }: Example): IllustratedText[] {
  return Array.isArray(situation) ? situation : [situation];
}

function listExampleParts({ examples }: TechniqueExplanation) {
  return examples.flatMap((example) => [
    ...listSituationParts(example),
    ...example.steps,
  ]);
}

function listPictures(explanation: TechniqueExplanation) {
  return listExampleParts(explanation).flatMap(({ pictures }) => pictures);
}

function listTexts(explanation: TechniqueExplanation): string[] {
  const exampleTexts = listExampleParts(explanation).map(({ text }) => text);
  const introductions = explanation.examples.flatMap(
    ({ introduction = [] }) => introduction,
  );
  return [...explanation.idea, ...introductions, ...exampleTexts];
}

function listSentences(explanation: TechniqueExplanation): string[] {
  return listTexts(explanation).flatMap((text) => text.split(/(?<=[.?:]) /));
}

/** Each pair is written as its sum and then its product, such as "9,20". */
function listPicturedPairs(exampleParts: IllustratedText[]): string[] {
  return exampleParts
    .flatMap(({ pictures }) => pictures)
    .flatMap((picture) => (picture.kind === "row" ? picture.partners : []))
    .map(({ pair: { smaller, larger } }) =>
      [smaller + larger, smaller * larger].join(),
    );
}

test("each row of the difficulty table has an explanation, in order", () => {
  assert.deepEqual(
    Object.keys(techniqueExplanations),
    difficultyTable.map(({ name }) => name),
  );
});

test("a short name leaves out everything from the colon onwards", () => {
  const shortNames = [
    [
      "Only pair for a grid number: repeated number",
      "Only pair for a grid number",
    ],
    ["Colouring: 4–5 pairs", "Colouring"],
    ["Closed group of 2", "Closed group of 2"],
  ];
  for (const [name, shortName] of shortNames) {
    assert.ok(name in techniqueExplanations);
    assert.equal(shortenTechniqueName(name), shortName);
  }
});

test("no sentence is too long to follow", () => {
  for (const [name, explanation] of everyExplanation) {
    for (const sentence of listSentences(explanation)) {
      const wordCount = sentence.split(" ").length;
      assert.ok(wordCount <= LONGEST_SENTENCE, `${name}: ${sentence}`);
    }
  }
});

test("nothing uses words like can't, which are easy to misread", () => {
  for (const [name, explanation] of everyExplanation) {
    assert.doesNotMatch(listTexts(explanation).join(" "), /n't\b/, name);
  }
});

test("techniques that build on each other share an explanation", () => {
  const namesByExplanation = new Map<TechniqueExplanation, string[]>();
  for (const [name, explanation] of everyExplanation) {
    const names = namesByExplanation.get(explanation) ?? [];
    namesByExplanation.set(explanation, [...names, name]);
  }
  const sharedNames = [...namesByExplanation.values()].filter(
    (names) => names.length > 1,
  );
  assert.deepEqual(sharedNames, [
    [
      "Only pair for a grid number: only ever one partner",
      "Only pair for a grid number: the rest are ruled out",
      "Only pair for a grid number: repeated number",
    ],
    [
      "Bottom strip fit: the rest visibly don't fit",
      "No room across several gaps",
    ],
    ["Only pair for a blank", "Only pair for a blank: several blanks"],
    ["One step ahead", "One step ahead: several blanks can't be filled"],
    ["Closed group of 2", "Closed group of 3", "Closed group of 4"],
    ["Odd group: leaves 3", "Odd group: leaves 5", "Odd group: leaves 7"],
    [
      "Counting blanks: 1 other number",
      "Counting blanks: 2–3 other numbers",
      "Counting blanks: 4+ other numbers",
    ],
    ["Colouring: 2–3 pairs", "Colouring: 4–5 pairs", "Colouring: 6+ pairs"],
    [
      "One-pair chain",
      "Two-pair chain",
      "Three-pair chain",
      "Four-pair chain",
      "Longer chain",
    ],
  ]);
});

test("each example has a heading if there are several", () => {
  for (const [name, { examples }] of everyExplanation) {
    const headings = examples.map(({ heading }) => heading);
    assert.equal(new Set(headings).size, examples.length, name);
    assert.equal(headings.includes(undefined), examples.length === 1, name);
  }
});

test("a situation shows the line after everything in the grid", () => {
  for (const [name, example] of everyExample) {
    for (const { pictures } of listSituationParts(example)) {
      const kinds = pictures.map(({ kind }) => kind);
      const lineIndex = kinds.indexOf("line");
      assert.ok([-1, kinds.length - 1].includes(lineIndex), name);
    }
  }
});

test("every example has steps, and most have pictures", () => {
  for (const [name, example] of everyExample) {
    const stepsWithoutPictures = example.steps.filter(
      ({ pictures }) => pictures.length === 0,
    );
    assert.ok(example.steps.length > 0, name);
    const situationPictures = listSituationParts(example).flatMap(
      ({ pictures }) => pictures,
    );
    assert.ok(situationPictures.length > 0, name);
    assert.ok(stepsWithoutPictures.length <= 1, name);
  }
});

test("the pictures only show pairs that really work", () => {
  for (const [name, explanation] of everyExplanation) {
    for (const picture of listPictures(explanation)) {
      if (picture.kind === "row") {
        for (const { pair } of picture.partners) {
          const { smaller, larger } = pair;
          assert.ok(
            [smaller + larger, smaller * larger].includes(picture.gridNumber),
            `${name}: ${picture.gridNumber} from ${smaller} and ${larger}`,
          );
        }
      }
    }
  }
});

test("the line in a picture goes up in order", () => {
  for (const [name, explanation] of everyExplanation) {
    for (const picture of listPictures(explanation)) {
      if (picture.kind === "line") {
        const numbers = picture.entries
          .map(({ number }) => number)
          .filter((number) => number !== null);
        const inOrder = [...numbers].sort((first, second) => first - second);
        assert.deepEqual(numbers, inOrder, name);
      }
    }
  }
});

test("every pair in the words is in the pictures too", () => {
  for (const [name, explanation] of everyExplanation) {
    const exampleParts = listExampleParts(explanation);
    const picturedPairs = listPicturedPairs(exampleParts);
    for (const { text } of exampleParts) {
      const namedPairs = text.matchAll(/\b(\d+) (?:pairs? )?with (\d+)\b/g);
      for (const [words, ...digits] of namedPairs) {
        const pair = digits
          .map(Number)
          .sort((first, second) => first - second)
          .join();
        assert.ok(picturedPairs.includes(pair), `${name}: ${words}`);
      }
    }
  }
});

test("the situation shows every pair that comes up in the steps", () => {
  for (const [name, example] of everyExample) {
    const situationParts = listSituationParts(example);
    const firstPairs = listPicturedPairs(situationParts);
    const firstNumbers = situationParts
      .flatMap(({ pictures }) => pictures)
      .flatMap((picture) => (picture.kind === "grid" ? picture.numbers : []));
    for (const pair of listPicturedPairs(example.steps)) {
      const bothNumbersShown = pair
        .split(",")
        .every((number) => firstNumbers.includes(Number(number)));
      assert.ok(
        firstPairs.includes(pair) || bothNumbersShown,
        `${name}: ${pair}`,
      );
    }
  }
});
