import assert from "node:assert/strict";
import { test } from "node:test";
import { spellOut } from "../../../src/logic/lineNeeds.ts";
import {
  findGivenNumbers,
  includesPair,
  listPairNumbers,
} from "../../../src/puzzle/puzzle.ts";
import type { NumberPair, Puzzle } from "../../../src/puzzle/puzzle.ts";
import { createBoardFromPuzzle } from "../../../src/website/board/board.ts";
import { fillCertainBlanks } from "../../../src/website/board/lineDeduction.ts";
import {
  explainSolvedBoard,
  solveBoard,
} from "../../../src/website/solving/boardSolver.ts";
import {
  explanationPuzzles,
  techniquePuzzles,
} from "../../../src/website/devPuzzles/devPuzzles.ts";
import type { TechniquePuzzle } from "../../../src/website/devPuzzles/devPuzzles.ts";
import type {
  Explanation,
  SolutionStage,
} from "../../../src/website/solving/solutionPath.ts";
import { techniqueExplanations } from "../../../src/website/explanations/techniqueExplanations.ts";
import {
  examplePuzzle,
  puzzleOfFours,
  puzzleWithManySolutions,
  puzzleWithTwo60s,
} from "../../examplePuzzles.ts";
import { describePuzzle, puzzleCollection } from "../../puzzleCollection.ts";

function findTechniquePuzzle(name: string): TechniquePuzzle {
  return techniquePuzzles.find((puzzle) => puzzle.name === name)!;
}

/** Solves a puzzle and explains its first few solutions. */
function explainPuzzle(
  puzzle: Puzzle,
  mostSolutions: number,
): { solution: NumberPair[]; stages: SolutionStage[] }[] {
  const board = createBoardFromPuzzle(puzzle);
  const result = solveBoard(board);
  assert.ok(!("problem" in result));
  const { solutions } = result;
  return solutions.slice(0, mostSolutions).map((solution, solutionIndex) => ({
    solution,
    stages: explainSolvedBoard(board, solutions, solutionIndex),
  }));
}

/** The steps to the first two solutions of each collected puzzle. */
const explainedCollection = puzzleCollection
  .filter(({ solutionCount }) => solutionCount > 0)
  .flatMap((puzzle) =>
    explainPuzzle(puzzle, 2).map(({ stages }) => ({ puzzle, stages })),
  );

/** The third step depends on ruling out a pair for another part of the puzzle first. */
const puzzleNeedingPairsElsewhere: Puzzle = {
  grid: [100, 20, 98, 10, 20, 17, 7, 6, 9, 6, 8, 21, 99, 9, 7, 70],
  line: [
    ...Array(3).fill(null),
    3,
    ...Array(2).fill(null),
    7,
    7,
    ...Array(4).fill(null),
    10,
    ...Array(3).fill(null),
  ],
};

function listPairsInOrder(pairs: NumberPair[]): string[] {
  return pairs.map(({ smaller, larger }) => `${smaller} and ${larger}`).sort();
}

/** Checks whether the pairs already found have used every copy of one of this pair's grid numbers. */
function isAlreadyTaken(
  { grid }: Puzzle,
  foundPairs: NumberPair[],
  pair: NumberPair,
): boolean {
  const listGridNumbers = ({ smaller, larger }: NumberPair) => [
    smaller + larger,
    smaller * larger,
  ];
  const usedNumbers = foundPairs.flatMap(listGridNumbers);
  const countCopies = (numbers: number[], wanted: number) =>
    numbers.filter((number) => number === wanted).length;
  return listGridNumbers(pair).some(
    (number) => countCopies(usedNumbers, number) === countCopies(grid, number),
  );
}

const LINE_FIT = "Bottom strip fit: the rest visibly don't fit";

/** A step has to guess if nothing makes a pair certain. */
function isGuess({ text }: Explanation): boolean {
  return text[0].startsWith("There's no deductive technique");
}

function listLines(stage: SolutionStage): string[] {
  return [
    ...stage.explanation.text,
    ...stage.explanation.answers.flatMap(({ answer }) => answer),
  ];
}

test("each solution has its own steps, one for each of its pairs", () => {
  const explainedPuzzles = [
    examplePuzzle,
    puzzleOfFours,
    puzzleWithManySolutions,
  ].map((puzzle) => explainPuzzle(puzzle, Infinity));
  for (const { solution, stages } of explainedPuzzles.flat()) {
    assert.deepEqual(
      listPairsInOrder(stages.map(({ placed }) => placed)),
      listPairsInOrder(solution),
    );
    stages.forEach(({ placedSoFar }, index) =>
      assert.equal(placedSoFar.length, index + 1),
    );
  }

  const manySolutions = explainedPuzzles.at(-1)!;
  const differentSteps = new Set(
    manySolutions.map(({ stages }) => stages.map(({ title }) => title).join()),
  );
  assert.equal(manySolutions.length, 112);
  assert.equal(differentSteps.size, 112);
});

test(
  "a step says why another pair is impossible, unless its numbers are " +
    "already paired",
  () => {
    const puzzle: Puzzle = {
      grid: [53, 48, 43, 462, 8, 53, 13, 12, 14, 36, 36, 15, 252, 396, 40, 322],
      line: [
        ...Array(5).fill(null),
        6,
        null,
        9,
        ...Array(3).fill(null),
        21,
        ...Array(3).fill(null),
        46,
      ],
    };
    const [{ stages }] = explainPuzzle(puzzle, 1);
    const stageFor43 = stages.find(
      ({ title }) => title === "43 pairs with 462 (21 and 22)",
    );
    const { text, techniques, options, answers } = stageFor43!.explanation;
    assert.deepEqual(text, [
      "The 43 in the grid has two possible partners, but 462 (21 and 22) " +
        "is the only remaining option.",
    ]);
    assert.deepEqual(
      options.map(({ heading, operation, state }) => [
        heading,
        operation,
        state,
      ]),
      [
        ["462", "×", "paired"],
        ["252", "×", "disabled"],
      ],
    );
    assert.deepEqual(answers, [
      {
        question: "Why not 252 (7 and 36)?",
        answer: [
          "The bottom strip only has room for one 7, which is already used.",
        ],
        techniques: [LINE_FIT],
      },
    ]);
    assert.deepEqual(techniques, []);
    const stageFor252 = stages.find(
      ({ title }) => title === "252 pairs with 48 (6 and 42)",
    );
    assert.deepEqual(stageFor252?.explanation.answers, []);
  },
);

test("a step rules out another partner by following what it would do", () => {
  const n = null;
  const puzzle = {
    grid: [90, 320, 60, 288, 19, 23, 14, 40, 240, 34, 24, 33, 48, 144, 32, 36],
    line: [n, n, 3, n, 4, n, n, n, n, n, n, n, 20, 20, n, n],
  };
  const [{ stages }] = explainPuzzle(puzzle, 1);
  const [{ title, explanation }] = stages;
  assert.equal(title, "240 pairs with 32 (12 and 20)");
  assert.deepEqual(explanation.text, [
    "The 240 in the grid has two possible partners, but only 32 (12 and " +
      "20) works.",
  ]);
  assert.deepEqual(
    explanation.options.map(({ heading, state }) => [heading, state]),
    [
      ["34", "unpaired"],
      ["32", "paired"],
    ],
  );
  assert.deepEqual(explanation.answers, [
    {
      question: "Why not 34 (10 and 24)?",
      answer: [
        "Suppose the 240 in the grid did pair with 34 (10 and 24).",
        "Then the 288 in the grid has to pair with 36 (12 and 24), because " +
          "the 34 in the grid is already paired up.",
        "Then the 320 in the grid has nothing left to pair with. The 36 in " +
          "the grid is already paired up. 48 (8 and 40) doesn't fit, " +
          "because the only places for 40 in the bottom strip have already " +
          "been taken by 24 and 24.",
      ],
      techniques: ["One-pair chain"],
    },
  ]);
});

test("a step uses a technique to rule out another partner", () => {
  const puzzle = findTechniquePuzzle("Closed group of 3");
  const [{ stages }] = explainPuzzle(puzzle, 1);
  const [{ title, explanation }] = stages;
  assert.equal(title, "19 pairs with 90 (9 and 10)");
  assert.deepEqual(explanation.text, [
    "The 19 in the grid has two possible partners, but only 90 (9 and 10) " +
      "works.",
  ]);
  assert.deepEqual(explanation.answers, [
    {
      question: "Why not 18 (1 and 18)?",
      answer: [
        "In the grid, 7, 9 and 9 can only pair with 8, 10 and 18.",
        "That's three numbers sharing three partners, so all of those " +
          "partners are needed there, including 18.",
      ],
      techniques: ["Closed group of 3"],
    },
  ]);
});

/** The fourth step is about the 4 in the line, which 10 and 24 could use as well. */
const puzzleAboutLineNumber: Puzzle = {
  grid: [90, 23, 60, 12, 16, 7, 8, 11, 6, 9, 10, 32, 15, 33, 24, 60],
  line: [...Array(6).fill(null), 3, 4, null, 5, 6, ...Array(5).fill(null)],
};

test("a step explains pairs that use its main grid number first", () => {
  const [{ stages }] = explainPuzzle(puzzleAboutLineNumber, 1);
  const { title, explanation } = stages[3];
  assert.equal(title, "12 pairs with 32 (4 and 8)");
  assert.deepEqual(
    explanation.answers.map(({ question }) => question),
    ["Why not 7 with 12 (3 and 4)?", "Why not 10 with 24 (4 and 6)?"],
  );
});

test("answers start with the number that the title starts with", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { title, explanation } of stages) {
      const mainNumber = Number(title.match(/\d+/)![0]);
      const useMainNumber = explanation.answers.map(({ question }) =>
        [...question.matchAll(/\((\d+) and (\d+)\)/g)].some(
          ([, first, second]) =>
            Number(first) + Number(second) === mainNumber ||
            Number(first) * Number(second) === mainNumber,
        ),
      );
      const mainNumberFirst = [...useMainNumber].sort(
        (first, second) => Number(second) - Number(first),
      );
      assert.deepEqual(
        useMainNumber,
        mainNumberFirst,
        `${title} on ${describePuzzle(puzzle)}`,
      );
    }
  }
});

test("the text names what each step is about", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { title, explanation } of stages) {
      const { text, focus } = explanation;
      // Where no technique helps, the first line says so, and the next one names the grid number.
      const line = text[0].startsWith("There's no deductive")
        ? text[1]
        : text[0];
      const message = `${title} on ${describePuzzle(puzzle)}`;
      assert.match(focus, / (grid|bottom strip)$/, message);
      assert.match(line, new RegExp(`(^| )${focus}\\b`), message);
    }
  }
});

test("a title starts with the grid number that its step is about", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { title, explanation } of stages) {
      const gridNumber = explanation.text[0].match(
        /^The (?:other )?(\d+) in the grid has/,
      )?.[1];
      assert.ok(
        gridNumber === undefined ||
          title.startsWith(`${gridNumber} pairs with`),
        `${title} on ${describePuzzle(puzzle)}`,
      );
    }
  }
});

test("a step explains its own pairs before any that it needs elsewhere", () => {
  const [{ stages }] = explainPuzzle(puzzleNeedingPairsElsewhere, 1);
  const { title, explanation, ruledOut } = stages[2];
  assert.equal(title, "6 pairs with 9 (3 and 3)");
  assert.deepEqual(
    explanation.answers.map(({ question }) => question),
    ["Why not 10 with 21 (3 and 7)?", "Why can't 9 pair with 20 (4 and 5)?"],
  );
  assert.equal(ruledOut.length, 2);
});

test("a step uses the technique that is being showcased", () => {
  const puzzle = findTechniquePuzzle("Odd group: leaves 5");
  const board = createBoardFromPuzzle(puzzle);
  const result = solveBoard(board);
  assert.ok(!("problem" in result));
  const explainWith = (showcasedTechnique?: string) =>
    explainSolvedBoard({ ...board, showcasedTechnique }, result.solutions, 0)
      .flatMap(listLines)
      .join(" ");
  const wording = /with only each other to pair with/;
  assert.match(explainWith(puzzle.name), wording);
  assert.doesNotMatch(explainWith(), wording);
});

test("a step names the technique behind each deduction", () => {
  for (const puzzle of techniquePuzzles) {
    const [{ stages }] = explainPuzzle(puzzle, 1);
    const { techniques, answers } = stages[puzzle.step - 1].explanation;
    const names = [
      ...techniques,
      ...answers.flatMap((each) => each.techniques),
    ];
    // A puzzle that has to be showcased solves in an easier way here.
    assert.ok(puzzle.isShowcased || names.includes(puzzle.name), puzzle.name);
  }
});

test("a step names both parts of a combined technique", () => {
  const combinations = explainedCollection
    .flatMap(({ stages }) => stages)
    .flatMap(({ explanation }) => explanation.answers)
    .filter(({ techniques }) => techniques.length > 1);
  assert.ok(combinations.length > 0);
  for (const { techniques, answer } of combinations) {
    assert.match(techniques[0], /^One step ahead$|chain$/);
    assert.match(answer[0], /^Suppose /);
  }
});

test("a step only says the rest are ruled out if nothing else says how", () => {
  const levelZero = "Only pair for a grid number: the rest are ruled out";
  const explanations = explainedCollection
    .flatMap(({ stages }) => stages)
    .map(({ explanation }) => explanation)
    .filter(({ techniques }) => techniques.includes(levelZero));
  assert.ok(explanations.length > 0);
  for (const { text, answers } of explanations) {
    assert.ok(
      answers.every(({ techniques }) => techniques.length === 0),
      text.join(" "),
    );
  }
});

test("a step names line fit under each option that does not fit", () => {
  const explanations = explainedCollection
    .flatMap(({ stages }) => stages)
    .map(({ explanation }) => explanation);
  const startsOfLineReasons = [
    "The only place",
    "There's only one place left",
    "There's no room for",
    "The bottom strip only has",
  ];
  const answersAboutLine = explanations
    .flatMap(({ answers }) => answers)
    .filter(({ answer }) =>
      startsOfLineReasons.some((start) => answer[0].startsWith(start)),
    );
  assert.ok(answersAboutLine.length > 0);
  for (const { question, techniques } of answersAboutLine) {
    assert.deepEqual(techniques, [LINE_FIT], question);
  }
  for (const { text, techniques, answers } of explanations) {
    const namesInAnswers = answers.flatMap((each) => each.techniques);
    assert.ok(
      !techniques.some((name) => namesInAnswers.includes(name)),
      text.join(" "),
    );
  }
});

test("every technique that a step names has an explanation", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { explanation, title } of stages) {
      const { techniques, answers } = explanation;
      const description = `${title} in ${describePuzzle(puzzle)}`;
      const names = [
        ...techniques,
        ...answers.flatMap((each) => each.techniques),
      ];
      if (isGuess(explanation)) {
        assert.deepEqual(techniques, [], description);
      } else {
        assert.ok(names.length > 0, description);
      }
      for (const name of names) {
        assert.ok(name in techniqueExplanations, `${name}: ${description}`);
      }
    }
  }
});

test("whatever a certain step rules out names a technique", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { explanation, ruledOut, title } of stages) {
      const { answers } = explanation;
      const description = `${title} in ${describePuzzle(puzzle)}`;
      // An option that does not fit in the line was already impossible before this step.
      const withTechnique = answers.filter(
        (each) =>
          each.techniques.length > 0 && !each.techniques.includes(LINE_FIT),
      );
      if (!isGuess(explanation)) {
        assert.equal(
          withTechnique.length > 0,
          ruledOut.length > 0,
          description,
        );
      }
      for (const { answer } of withTechnique) {
        assert.doesNotMatch(answer[0], /^Already ruled out/, description);
      }
    }
  }
});

test("a step only disables an option that was impossible before it", () => {
  for (const puzzle of [
    examplePuzzle,
    puzzleWithTwo60s,
    puzzleWithManySolutions,
  ]) {
    const [{ stages }] = explainPuzzle(puzzle, 1);
    for (const { explanation, ruledOut } of stages) {
      for (const { pair, state } of explanation.options) {
        assert.ok(state !== "disabled" || !includesPair(ruledOut, pair));
      }
      const optionsRuledOut = explanation.options.filter(({ pair }) =>
        includesPair(ruledOut, pair),
      );
      for (const { state } of optionsRuledOut) {
        assert.equal(state, "unpaired");
      }
    }
  }
});

test("whatever a step rules out is wrong, and has its own question", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const [stageIndex, stage] of stages.entries()) {
      const { title, ruledOut } = stage;
      const placedFromHere = stages
        .slice(stageIndex)
        .map(({ placed }) => placed);
      const message = `${title} on ${describePuzzle(puzzle)}`;
      const questions = stage.explanation.answers
        .map(({ question }) => question)
        .join(" ");
      assert.ok(
        ruledOut.every(
          (pair) =>
            questions.includes(`(${pair.smaller} and ${pair.larger})`) &&
            !includesPair(placedFromHere, pair),
        ),
        message,
      );
    }
  }
});

test(
  "a pair that could be used twice is still an option after " + "its first use",
  () => {
    // 48 is in the grid twice, and so is 16. One of each is already paired up by the time that 60 is.
    const n = null;
    const puzzle = {
      grid: [16, 48, 12, 120, 60, 27, 48, 60, 16, 19, 23, 10, 60, 7, 32, 26],
      line: [n, 2, n, n, 4, n, 5, 6, n, n, n, n, n, n, n, n],
    };
    const [{ stages }] = explainPuzzle(puzzle, 1);
    const stageIndex = stages.findIndex(
      ({ title }) => title === "16 pairs with 60 (6 and 10)",
    );
    const { text, options, answers } = stages[stageIndex].explanation;
    assert.ok(
      stages
        .slice(0, stageIndex)
        .some(({ title }) =>
          /^(16 pairs with 48|48 pairs with 16) \(4 and 12\)$/.test(title),
        ),
    );
    assert.deepEqual(text, [
      "The other 16 in the grid has three possible partners, and one of " +
        "them has already been ruled out. Of the ones that are left, only " +
        "60 (6 and 10) works.",
    ]);
    assert.deepEqual(
      options.map(({ heading, state }) => [heading, state]),
      [
        ["48", "unpaired"],
        ["60", "paired"],
        ["10", "disabled"],
      ],
    );
    assert.equal(answers[0].question, "Why not 48 (4 and 12)?");
  },
);

test("a hard step goes through every partner that a number has left", () => {
  const { grid, line } = explanationPuzzles.find(
    ({ name }) => name === "Separate cases",
  )!;
  const answers = explainPuzzle({ grid, line }, 1)
    .flatMap(({ stages }) => stages)
    .flatMap(({ explanation }) => explanation.answers);
  const splits = answers.filter(({ answer }) =>
    answer.some((line) => line.startsWith("If it's ")),
  );
  assert.ok(splits.length > 0);
  for (const { answer } of splits) {
    const split = answer.find((line) => / can only pair with /.test(line))!;
    const partners = split
      .slice(split.indexOf("can only pair with"))
      .split(". ")[0]
      .match(/\d+(?= \()/g);
    const cases = answer
      .filter((line) => line.startsWith("If it's "))
      .map((line) => line.match(/\d+/)![0]);
    assert.deepEqual(cases, partners);
  }
});

test("a step says when other solutions go a different way", () => {
  const [{ stages }] = explainPuzzle(puzzleWithManySolutions, 1);
  const choices = stages.filter(({ title }) => title.startsWith("Choose: "));
  assert.ok(choices.length > 0);
  for (const choice of choices) {
    assert.match(
      choice.explanation.text[0],
      /^There's no deductive technique we can use here/,
    );
    assert.ok(listLines(choice).includes("Other solutions use that."));
    const states = choice.explanation.options.map(({ state }) => state);
    assert.ok(states.includes("paired") && states.includes("unpaired"));
  }
});

test("a step says if every option left leads to a solution", () => {
  let everyOptionCount = 0;
  let someOptionsCount = 0;
  for (const { puzzle, stages } of explainedCollection) {
    for (const { title, explanation, ruledOut } of stages) {
      const [firstLine] = explanation.text;
      if (!firstLine.startsWith("There's no deductive technique")) {
        continue;
      }
      const saysEveryOption = firstLine.endsWith(
        "Fortunately in this case, every option leads to a solution.",
      );
      const optionsLeft = explanation.options.filter(
        ({ state }) => state !== "disabled",
      );
      const doAllLead = optionsLeft.every(
        ({ pair }) => !includesPair(ruledOut, pair),
      );
      const message = `${title} on ${describePuzzle(puzzle)}`;
      assert.equal(saysEveryOption, doAllLead, message);
      if (saysEveryOption) {
        everyOptionCount++;
        assert.ok(optionsLeft.length > 1, message);
      } else {
        someOptionsCount++;
      }
    }
  }
  assert.ok(everyOptionCount > 0 && someOptionsCount > 0);
});

test("a puzzle with one solution never offers a choice", () => {
  const puzzlesWithOneSolution = explainedCollection.filter(
    ({ puzzle }) => puzzle.solutionCount === 1,
  );
  for (const { puzzle, stages } of puzzlesWithOneSolution) {
    assert.ok(
      stages.every(({ title }) => !title.startsWith("Choose: ")),
      describePuzzle(puzzle),
    );
  }
});

test("every explanation is complete and readable", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const [stageIndex, stage] of stages.entries()) {
      const message = `${stage.title} on ${describePuzzle(puzzle)}`;
      const foundPairs = stages
        .slice(0, stageIndex)
        .map(({ placed }) => placed);
      const { options } = stage.explanation;
      const questions = stage.explanation.answers
        .map(({ question }) => question)
        .join(" ");
      for (const { pair } of options.filter(
        ({ state }) => state === "disabled",
      )) {
        const hasReason = questions.includes(
          `(${pair.smaller} and ${pair.larger})`,
        );
        assert.equal(
          hasReason,
          !isAlreadyTaken(puzzle, foundPairs, pair),
          message,
        );
      }
      for (const line of listLines(stage)) {
        assert.match(line, /^[A-Z0-9].*[.:]$/, message);
        assert.doesNotMatch(
          line,
          /undefined|null|NaN|Infinity| \.|guess/,
          message,
        );
      }
    }
  }
});

test("a step counts the options that were already ruled out", () => {
  let countsChecked = 0;
  for (const { puzzle, stages } of explainedCollection) {
    for (const { title, explanation, ruledOut } of stages) {
      const text = explanation.text.join(" ");
      const message = `${title} on ${describePuzzle(puzzle)}`;
      const ruledOutEarlier = explanation.options.filter(
        ({ state }) => state === "disabled",
      );
      const ruledOutNow = explanation.options.filter(({ pair }) =>
        includesPair(ruledOut, pair),
      );
      if (text.includes("is the only remaining option")) {
        countsChecked++;
        assert.equal(
          ruledOutEarlier.length,
          explanation.options.length - 1,
          message,
        );
      }
      const countInText = text.match(
        /(\w+) of them (has|have) already been ruled out/,
      )?.[1];
      if (countInText !== undefined) {
        countsChecked++;
        assert.equal(countInText, spellOut(ruledOutEarlier.length), message);
        assert.equal(
          explanation.options.length,
          ruledOutEarlier.length + ruledOutNow.length + 1,
          message,
        );
      }
    }
  }
  assert.ok(countsChecked > 0);
});

test(
  "every sentence says whether its numbers are in the grid " +
    "or the bottom strip",
  () => {
    const partner = /\d+s? \(\d+ and \d+\)/g;
    // These carry on from a sentence that has just said where its numbers are.
    const waysToReferBack = [
      "That \\d+ ",
      "Those \\d+s ",
      "If it's \\d+, ",
      "Of the ones that are left, ",
      "Already ruled out in step \\d+",
      "One way is ",
      "The other way is ",
      "The rest: ",
      "That's \\w+ numbers sharing ",
      "That leaves no room ",
      "That only leaves room ",
    ];
    const refersBack = new RegExp(`^(${waysToReferBack.join("|")})`);
    for (const { puzzle, stages } of explainedCollection) {
      const sentences = stages
        .flatMap(listLines)
        .flatMap((line) => line.split(/(?<=\.) /));
      for (const sentence of sentences) {
        const mentionsNumber = /\d/.test(sentence.replace(partner, ""));
        const isClear =
          /\b(grid|bottom strip)\b/.test(sentence) || refersBack.test(sentence);
        assert.ok(
          !mentionsNumber || isClear,
          `${sentence} on ${describePuzzle(puzzle)}`,
        );
      }
    }
  },
);

test("a pair that an earlier step ruled out is not explained again", () => {
  let laterMentions = 0;
  for (const { puzzle, stages } of explainedCollection) {
    stages.forEach((stage, stageIndex) => {
      for (const line of listLines(stage)) {
        const earlierStep = line.match(
          /^Already ruled out in step (\d)\.$/,
        )?.[1];
        if (earlierStep !== undefined) {
          laterMentions++;
          assert.ok(Number(earlierStep) <= stageIndex, describePuzzle(puzzle));
        }
      }
    });
  }
  assert.ok(laterMentions > 0);
});

test("a supposition names the pair that it is about", () => {
  let suppositionCount = 0;
  for (const puzzle of techniquePuzzles) {
    const [{ stages }] = explainPuzzle(puzzle, 1);
    const answers = stages.flatMap(({ explanation }) => explanation.answers);
    for (const { question, answer } of answers) {
      const supposedPair = answer[0].match(/^Suppose .* did pair with (.*)\.$/);
      if (supposedPair !== null) {
        suppositionCount++;
        assert.ok(question.includes(supposedPair[1]), question);
      }
    }
  }
  assert.ok(suppositionCount > 0);
});

test("each step also shows what the steps before it ruled out", () => {
  for (const { stages } of explainPuzzle(puzzleWithManySolutions, 5)) {
    let ruledOutBefore: NumberPair[] = [];
    for (const { ruledOut, ruledOutSoFar } of stages) {
      assert.ok(
        [...ruledOutBefore, ...ruledOut].every((pair) =>
          includesPair(ruledOutSoFar, pair),
        ),
      );
      ruledOutBefore = ruledOutSoFar;
    }
  }
});

test("a step explains numbers that cannot go in the line straight away", () => {
  const [{ stages }] = explainPuzzle(examplePuzzle, 1);
  const findNotes = (step: number) => stages[step - 1].explanation.lineNotes;
  // This step finds 18 and 19, which the line starts with.
  assert.deepEqual(findNotes(1), []);
  assert.deepEqual(findNotes(4), [
    "6 is already in the bottom strip, but we do not have enough " +
      "information to place 44 yet. We're currently holding 44 and 10.",
  ]);
  assert.deepEqual(findNotes(5), [
    "2 can be placed in the bottom strip, but we do not have enough " +
      "information to place 26 yet. We're currently holding 26, 10 and 44.",
  ]);
  assert.deepEqual(findNotes(8), [
    "We now know enough to add some numbers to the bottom strip that we " +
      "were holding from previous steps: 10, 44, 26, 14 and 32.",
  ]);
  const [firstStage] = explainPuzzle(puzzleOfFours, 1)[0].stages;
  assert.deepEqual(firstStage.explanation.lineNotes, [
    "We cannot be sure where either number goes in the bottom strip yet, so " +
      "we'll hold them for now. We're currently holding 2 and 2.",
  ]);
});

test("each step fills in only the line numbers that are certain by then", () => {
  for (const { puzzle, stages } of explainedCollection) {
    let previousLine = puzzle.line;
    for (const { line, placedSoFar } of stages) {
      const numbers = listPairNumbers(placedSoFar);
      assert.deepEqual(line, fillCertainBlanks(previousLine, numbers));
      previousLine = line;
    }
    assert.ok(!previousLine.includes(null), describePuzzle(puzzle));
  }
});

test("a step says which numbers are held, and when they can go in", () => {
  for (const { puzzle, stages } of explainedCollection) {
    for (const { line, placedSoFar, explanation } of stages) {
      const notes = explanation.lineNotes.join(" ");
      const held = listPairNumbers(placedSoFar);
      for (const number of findGivenNumbers(line)) {
        const index = held.indexOf(number);
        if (index !== -1) {
          held.splice(index, 1);
        }
      }
      const listed = notes.match(/currently holding ([^.]*)\./)?.[1];
      if (listed !== undefined) {
        const listedNumbers = listed.match(/\d+/g)!.map(Number);
        assert.deepEqual(
          listedNumbers.sort((first, second) => first - second),
          held.sort((first, second) => first - second),
          describePuzzle(puzzle),
        );
      }
    }
    assert.doesNotMatch(
      stages.at(-1)!.explanation.lineNotes.join(" "),
      /holding \d/,
    );
  }
});
