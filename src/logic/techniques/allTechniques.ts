import { createChain, createSeparateCases } from "./chain.ts";
import { createClosedGroup } from "./closedGroup.ts";
import { createColouring } from "./colouring.ts";
import { createCountingBlanks } from "./countingBlanks.ts";
import { createEightSumsEightProducts } from "./eightSumsEightProducts.ts";
import { createLoop } from "./loop.ts";
import { createNoRoomAcrossSeveralGaps } from "./noRoomAcrossSeveralGaps.ts";
import { createOddGroup } from "./oddGroup.ts";
import { placingRatings } from "./placing.ts";
import { combineLevels } from "./technique.ts";
import type { Rating, Technique } from "./technique.ts";
import { createTwoGridNumbersTogether } from "./twoGridNumbersTogether.ts";

const plainChain = { countsBlanks: false, helper: null };

const closedGroupOf2 = createClosedGroup(2, 2);
const closedGroupOf3 = createClosedGroup(3, 3);
const closedGroupOf4 = createClosedGroup(4, 4);
const countingBlanksWithOneOther = createCountingBlanks({
  name: "Counting blanks: 1 other number",
  level: 4,
  otherNumbers: { fewest: 0, most: 1 },
});
const noRoomAcrossSeveralGaps = createNoRoomAcrossSeveralGaps(4);
const smallColouring = createColouring({
  name: "Colouring: 2–3 pairs",
  level: 4,
  colouredPairs: { fewest: 2, most: 3 },
});

const oneStepAhead = createChain({
  name: "One step ahead",
  level: 2,
  forcedPairs: { fewest: 0, most: 0 },
  ...plainChain,
});
const onePairChain = createChain({
  name: "One-pair chain",
  level: 4,
  forcedPairs: { fewest: 1, most: 1 },
  ...plainChain,
});
const twoPairChain = createChain({
  name: "Two-pair chain",
  level: 5,
  forcedPairs: { fewest: 2, most: 2 },
  ...plainChain,
});
const threePairChain = createChain({
  name: "Three-pair chain",
  level: 6,
  forcedPairs: { fewest: 3, most: 3 },
  ...plainChain,
});
const fourPairChain = createChain({
  name: "Four-pair chain",
  level: 7,
  forcedPairs: { fewest: 4, most: 4 },
  ...plainChain,
});
const longerChain = createChain({
  name: "Longer chain",
  level: 8,
  forcedPairs: { fewest: 5, most: Infinity },
  ...plainChain,
});

/** Every technique that rules pairs out by itself, in the order that they are tried. */
const mainTechniques: Technique[] = [
  oneStepAhead,
  closedGroupOf2,

  closedGroupOf3,
  createChain({
    name: "One step ahead: several blanks can't be filled",
    level: 3,
    forcedPairs: { fewest: 0, most: 0 },
    countsBlanks: true,
    helper: null,
  }),

  closedGroupOf4,
  createOddGroup(3, 4),
  countingBlanksWithOneOther,
  noRoomAcrossSeveralGaps,
  smallColouring,
  createEightSumsEightProducts(4),
  onePairChain,

  createLoop({
    name: "Loop of 4",
    level: 5,
    gridNumbers: { fewest: 4, most: 4 },
  }),
  createTwoGridNumbersTogether(5),
  createCountingBlanks({
    name: "Counting blanks: 2–3 other numbers",
    level: 5,
    otherNumbers: { fewest: 2, most: 3 },
  }),
  createColouring({
    name: "Colouring: 4–5 pairs",
    level: 5,
    colouredPairs: { fewest: 4, most: 5 },
  }),
  createOddGroup(5, 5),
  twoPairChain,

  createCountingBlanks({
    name: "Counting blanks: 4+ other numbers",
    level: 6,
    otherNumbers: { fewest: 4, most: Infinity },
  }),
  createColouring({
    name: "Colouring: 6+ pairs",
    level: 6,
    colouredPairs: { fewest: 6, most: Infinity },
  }),
  createOddGroup(7, 6),
  threePairChain,

  fourPairChain,

  createSeparateCases(8),
  longerChain,
];

/** Each row of the difficulty table, from the easiest to the hardest. */
export const difficultyTable: Rating[] = sortByLevel([
  ...placingRatings,
  ...mainTechniques,
]);

/** Chains that also need something else along the way, which makes them harder. */
const combinedChains: Technique[] = [
  ...[onePairChain, twoPairChain, threePairChain, fourPairChain].map(
    (chain, index) => ({
      ...createChain({
        name: `${chain.name}: several blanks`,
        level: chain.level + 1,
        forcedPairs: { fewest: index + 1, most: index + 1 },
        countsBlanks: true,
        helper: null,
      }),
      combinedRatings: [chain],
    }),
  ),
  ...[oneStepAhead, onePairChain, twoPairChain].flatMap(
    (chain, forcedPairCount) =>
      [
        closedGroupOf2,
        closedGroupOf3,
        closedGroupOf4,
        countingBlanksWithOneOther,
        noRoomAcrossSeveralGaps,
        smallColouring,
      ].map((helper) => ({
        ...createChain({
          name: `${chain.name} with ${helper.name}`,
          level: combineLevels([chain.level, helper.level]),
          forcedPairs: { fewest: forcedPairCount, most: forcedPairCount },
          countsBlanks: false,
          helper,
        }),
        combinedRatings: [chain, helper],
      })),
  ),
];

/** Everything that can rule pairs out, with the easiest first. */
export const eliminatingTechniques: Technique[] = sortByLevel([
  ...mainTechniques,
  ...combinedChains,
]);

/** Techniques with the same level stay in the order that they are listed in. */
function sortByLevel<Item extends Rating>(items: Item[]): Item[] {
  return [...items].sort((first, second) => first.level - second.level);
}
