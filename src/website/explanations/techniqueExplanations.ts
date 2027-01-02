import type { NumberPair } from "../../puzzle/puzzle.ts";
import {
  findPartnerNumber,
  joinWords,
} from "../../logic/techniques/technique.ts";

export type TechniqueExplanation = {
  /** Only needed if this explains techniques with different names. */
  title?: string;
  /** What the technique is, with one thought in each paragraph. */
  idea: string[];
  /** The first is the simplest, and each of the others takes the idea further. */
  examples: Example[];
};

export type Example = {
  /** What sets this example apart, if there are several. */
  heading?: string;
  /** What is new since the example before. */
  introduction?: string[];
  /** What the player can see, or has already worked out. This can be in several parts, to set the scene gradually. */
  situation: IllustratedText | IllustratedText[];
  /** What to work out from there, with one stage of the thinking in each. */
  steps: IllustratedText[];
};

export type IllustratedText = {
  text: string;
  pictures: Picture[];
};

export type Picture =
  | { kind: "row"; gridNumber: number; partners: PicturedPartner[] }
  | { kind: "line"; entries: PicturedEntry[] }
  | { kind: "grid"; numbers: number[] }
  | { kind: "gridNumbers"; numbers: number[] }
  | { kind: "heading"; text: string };

/** Something that a grid number could pair with. */
export type PicturedPartner = {
  pair: NumberPair;
  state: "possible" | "tried" | "right" | "wrong";
};

/** One place in the line. */
export type PicturedEntry = {
  /** This is null for a blank. */
  number: number | null;
  state: "plain" | "highlighted" | "used";
};

const blank = plain(null);
const highlightedBlank = highlighted(null);

const thirteenAndSeventeen = [
  row(13, possible(3, 10), possible(6, 7)),
  row(17, possible(2, 15), possible(3, 14)),
];
const twoWaysForThirteenAndSeventeen = [
  heading("Way 1"),
  row(13, possible(3, 10)),
  row(17, possible(3, 14)),
  heading("Way 2"),
  row(13, possible(6, 7)),
  row(17, possible(2, 15)),
];

const groupNeedsThirty = illustrate(
  "11 has 30 as an option too, but the group needs it. So you can rule it out.",
  row(11, possible(3, 8), wrong(5, 6)),
);

const thirteenNeedsTwoBlanks = illustrate(
  "13 with 42 needs a 6 and a 7, and there's only one blank left for them. " +
    "So you can rule it out.",
  row(13, possible(3, 10), wrong(6, 7)),
);

/** Each of these has to use its second pair in a chain, because the number before it has taken its first partner. */
const chainLinks: ChainLink[] = [
  { gridNumber: 11, taken: [3, 8], onlyOption: [5, 6] },
  { gridNumber: 13, taken: [3, 10], onlyOption: [6, 7] },
  { gridNumber: 17, taken: [3, 14], onlyOption: [5, 12] },
];

const onlyPairForGridNumber: TechniqueExplanation = {
  idea: [
    "Every number in the grid has to pair with another one. If a grid number only " +
      "has one possible partner, then they must pair up.",
  ],
  examples: [
    {
      heading: "One partner from the start",
      introduction: [
        "You can pair these up without having to work anything else out first.",
      ],
      situation: illustrate(
        "Imagine these were the numbers in the grid, and you wanted to find " +
          "a partner for 9.",
        grid(9, 11, 12, 19, 20, 24),
      ),
      steps: [
        illustrate(
          "The only numbers that 9 can ever pair with are 6, 8, 10, 14, 18 " +
            "and 20.",
        ),
        illustrate(
          "20 is the only one of those in the grid, so 9 has to pair with 20.",
          row(9, right(4, 5)),
        ),
      ],
    },
    {
      heading: "Down to one partner",
      introduction: [
        "As you work through the puzzle, you'll rule out options. Keep checking " +
          "to see if any of the grid numbers have only one option left.",
      ],
      situation: illustrate(
        "Imagine you had these three options for 9 in the grid.",
        row(9, possible(2, 7), possible(3, 6), possible(4, 5)),
      ),
      steps: [
        illustrate(
          "Then you find out that 14 and 18 both pair with other grid numbers.",
          row(9, wrong(2, 7), wrong(3, 6), possible(4, 5)),
        ),
        illustrate(
          "So 9's only option left is 20.",
          row(9, wrong(2, 7), wrong(3, 6), right(4, 5)),
        ),
      ],
    },
    {
      heading: "Repeated number",
      introduction: [
        "The same number can appear in the grid more than once. If there are " +
          "two of the same number, and exactly two other numbers they can " +
          "pair with, they must pair up with both of them. Same if there are " +
          "three identical numbers with exactly three possible partners.",
      ],
      situation: illustrate(
        "Imagine you had two 11s in the grid, and these were the only " +
          "partners left for them.",
        row(11, possible(4, 7), possible(5, 6)),
        row(11, possible(4, 7), possible(5, 6)),
      ),
      steps: [
        illustrate(
          "One must pair up with 28, and the other with 30.",
          row(11, right(4, 7)),
          row(11, right(5, 6)),
        ),
      ],
    },
  ],
};

const bottomStripFit: TechniqueExplanation = {
  title: "Bottom strip fit",
  idea: [
    "The bottom strip always goes in order from smallest to largest, so " +
      "each number can only go in certain places.",
    "If there's no room in the bottom strip for the numbers in a pair, that " +
      "pair must be wrong. Sometimes that narrows a grid number's options " +
      "down to just one pair.",
  ],
  examples: [
    {
      heading: "One gap",
      situation: illustrate(
        "Say you had these two options for 10 in the grid, and this was " +
          "part of the bottom strip.",
        row(10, possible(3, 7), possible(4, 6)),
        line(plain(6), plain(8)),
      ),
      steps: [
        illustrate(
          "The bottom strip goes straight from 6 to 8, so there's nowhere " +
            "for a 7 to go.",
          line(highlighted(6), highlighted(8)),
        ),
        illustrate(
          "Pairing 10 with 21 needs a 7, so we can rule that out. That " +
            "means 10 has to pair with 24.",
          row(10, wrong(3, 7), right(4, 6)),
        ),
      ],
    },
    {
      heading: "Several gaps",
      introduction: [
        "You can usually tell by checking one gap in the bottom strip. It " +
          "gets harder when a number could go in two different gaps, because " +
          "filling one changes what's left for the other.",
        "So count across all of those gaps at once, including the numbers " +
          "from pairs you've already found. If a pair would mean there were " +
          "more numbers than blanks, you can rule it out.",
      ],
      situation: illustrate(
        "Say you had these options for 12 in the grid, and this was part " +
          "of the bottom strip. The pairs you'd found so far needed two 5s " +
          "and two 7s.",
        row(12, possible(3, 9), possible(5, 7)),
        line(plain(3), blank, plain(5), blank, plain(7), blank, plain(9)),
      ),
      steps: [
        illustrate(
          "A 5 could go in two of the blanks, and so could a 7, but they " +
            "share the one in the middle.",
          heading("Places for a 5"),
          line(
            plain(3),
            highlightedBlank,
            plain(5),
            highlightedBlank,
            plain(7),
            blank,
            plain(9),
          ),
          heading("Places for a 7"),
          line(
            plain(3),
            blank,
            plain(5),
            highlightedBlank,
            plain(7),
            highlightedBlank,
            plain(9),
          ),
        ),
        illustrate(
          "One 5 and one 7 are already in the bottom strip. The other 5 " +
            "and the other 7 will take up two of the three blanks, so " +
            "there's only one left.",
        ),
        illustrate(
          "12 with 35 needs one more 5 and one more 7. Either of them " +
            "would fit, but there's no room for both. So you can rule it " +
            "out.",
          row(12, possible(3, 9), wrong(5, 7)),
        ),
      ],
    },
  ],
};

const onlyPairForBlank: TechniqueExplanation = {
  idea: [
    "Every blank in the bottom strip has to be filled by a number from one " +
      "of the pairs. You might not know which number goes there yet, but the " +
      "numbers on each side tell you what it could be.",
    "If you can only find one pair with a number that would fit, that pair " +
      "must be right.",
  ],
  examples: [
    {
      heading: "One blank",
      situation: illustrate(
        "Say you had these options for 11 in the grid, and this blank in the " +
          "bottom strip. No other pair had a number that would fit the blank.",
        row(11, possible(3, 8), possible(5, 6)),
        line(plain(7), highlightedBlank, plain(9)),
      ),
      steps: [
        illustrate(
          "The bottom strip goes in order, so the blank could only be 7, 8 " +
            "or 9. The only option that uses any of those is 11 with 24.",
          row(11, possible(3, 8)),
        ),
        illustrate(
          "Something has to fill the blank, so 11 must pair with 24. That " +
            "means the 8 goes in the blank.",
          row(11, right(3, 8)),
          line(plain(7), highlighted(8), plain(9)),
        ),
      ],
    },
    {
      heading: "Several blanks",
      introduction: [
        "Sometimes no single blank tells you anything, but a few blanks next " +
          "to each other do.",
        "Count the blanks, then count the numbers you have left that would " +
          "fit in them. If you could not fill them all without one of the " +
          "pairs, that pair must be right.",
      ],
      situation: illustrate(
        "Say these were the only pairs left with a number that would fit " +
          "these two blanks in the bottom strip.",
        row(12, possible(3, 9)),
        row(17, possible(8, 9)),
        line(plain(7), highlightedBlank, highlightedBlank, plain(10)),
      ),
      steps: [
        illustrate("12 with 27 could only fill one of them, with its 9."),
        illustrate(
          "You need 17 with 72 to fill the other, so that pair must be right.",
          row(17, right(8, 9)),
        ),
      ],
    },
  ],
};

const oneStepAhead: TechniqueExplanation = {
  idea: [
    "Sometimes you need to make a guess and see what would happen next.",
    "If another number in the grid would be left with no partner, the pair " +
      "you started with cannot be right. The same goes if there would be " +
      "nothing left to fill part of the bottom strip.",
  ],
  examples: [
    {
      heading: "A number left with no partner",
      situation: illustrate(
        "Imagine you had these options for 10 and 11 in the grid, and there " +
          "was only one 3 in the bottom strip.",
        row(10, possible(3, 7), possible(4, 6)),
        row(11, possible(3, 8), possible(5, 6)),
      ),
      steps: [
        illustrate(
          "You want to know if 11 could pair with 24, so you try it out. " +
            "That would use up 24, and also the 3 in the bottom strip.",
          row(11, tried(3, 8)),
          line(used(3)),
        ),
        illustrate(
          "Now look at 10. It cannot have 24, because 11 has just taken it. " +
            "It cannot have 21 either, because that needs a 3.",
          row(10, wrong(3, 7), wrong(4, 6)),
        ),
        illustrate(
          "That leaves 10 with no partner at all. So 11 cannot pair with 24, " +
            "and you can rule it out.",
          row(11, wrong(3, 8), possible(5, 6)),
        ),
      ],
    },
    {
      heading: "Blanks left with nothing to fill them",
      introduction: [
        "When you look one step ahead, it's easy to only check the numbers " +
          "in the grid. But a pair can go wrong in the bottom strip as well.",
        "After you try a pair, look for blanks that are next to each other, " +
          "and count the numbers you have left to fill them. If there are " +
          "not enough, you can rule the pair out.",
      ],
      situation: illustrate(
        "Say you had these options for 12, 17 and 18 in the grid, and these " +
          "two blanks in the bottom strip. No other pair had a number that " +
          "would fit the blanks.",
        row(12, possible(3, 9), possible(6, 6)),
        row(17, possible(5, 12), possible(8, 9)),
        row(18, possible(4, 14), possible(6, 12)),
        line(plain(7), highlightedBlank, highlightedBlank, plain(10)),
      ),
      steps: [
        illustrate(
          "Now try 18 with 72. That takes 72 away from 17.",
          row(18, tried(6, 12)),
          row(17, possible(5, 12), wrong(8, 9)),
        ),
        illustrate(
          "All you have left for the two blanks is the 9 from 12 with 27. So " +
            "you can rule out 18 with 72.",
          row(18, possible(4, 14), wrong(6, 12)),
        ),
      ],
    },
  ],
};

const closedGroup: TechniqueExplanation = {
  title: "Closed group",
  idea: [
    "Sometimes you find two numbers in the grid that can only pair with the " +
      "same two partners. You might not know which one goes with which, but " +
      "you do know that they need one each.",
    "That means both of those partners are taken, so no other number in the " +
      "grid can have them.",
    "It works the same way with three numbers that only have three partners " +
      "between them, or with four that have four.",
  ],
  examples: [
    {
      heading: "Closed group of 2",
      situation: illustrate(
        "Imagine you had these options for 11, 13 and 17 in the grid.",
        row(11, possible(3, 8), possible(5, 6)),
        ...thirteenAndSeventeen,
      ),
      steps: [
        illustrate(
          "13 and 17 can only pair with 30 and 42. There are only two ways " +
            "this can go, and both of them use 30 and 42.",
          ...twoWaysForThirteenAndSeventeen,
        ),
        illustrate(
          "11 has 30 as an option too. You know that 30 will be used by one " +
            "of the others, so you can rule it out.",
          row(11, possible(3, 8), wrong(5, 6)),
        ),
      ],
    },
    {
      heading: "Closed group of 3",
      introduction: [
        "Three numbers are harder to spot than two, because they might not " +
          "all have the same options. What matters is that there are only " +
          "three different partners in total.",
      ],
      situation: illustrate(
        "Imagine you had these options for 11, 13, 17 and 23 in the grid.",
        row(11, possible(3, 8), possible(5, 6)),
        row(13, possible(3, 10), possible(6, 7)),
        row(17, possible(2, 15), possible(3, 14), possible(5, 12)),
        row(23, possible(2, 21), possible(3, 20)),
      ),
      steps: [
        illustrate(
          "13, 17 and 23 do not all have the same options, but between them " +
            "they only have these three partners.",
          gridNumbers(30, 42, 60),
        ),
        groupNeedsThirty,
      ],
    },
    {
      heading: "Closed group of 4",
      introduction: [
        "With four, it rarely looks like a group at first. Each number might " +
          "only have two or three of the four partners, and they might all " +
          "have different ones.",
        "One way to find it is to start with a number that has few options, " +
          "and add another number that shares some of them. Keep going until " +
          "you have as many numbers as partners.",
      ],
      situation: illustrate(
        "Imagine you had these options for 11, 13, 17, 19 and 23 in the grid.",
        row(11, possible(3, 8), possible(5, 6)),
        row(13, possible(3, 10), possible(6, 7)),
        row(17, possible(2, 15), possible(5, 12)),
        row(19, possible(4, 15), possible(9, 10)),
        row(23, possible(2, 21), possible(3, 20), possible(5, 18)),
      ),
      steps: [
        illustrate(
          "Start with 13, then add 17, which shares 30 with it. 19 shares 60 " +
            "with 17, and 23 does not add any new partners. That's four " +
            "numbers with four partners.",
          gridNumbers(30, 42, 60, 90),
        ),
        groupNeedsThirty,
      ],
    },
  ],
};

const oddGroup: TechniqueExplanation = {
  idea: [
    "When you try out a pair, you usually look for a number that has no " +
      "partner left. This finds something that's easier to miss, where every " +
      "number still has a partner, but they cannot all be paired up at once.",
    "It happens when a pair cuts three numbers off from the rest of the " +
      "grid, so that they only have each other. Two of them could pair up, " +
      "but the third would always be left over.",
    "The same goes for five numbers, or seven, because an odd number of them " +
      "can never all pair up. The more there are, the harder it is to notice.",
  ],
  examples: [
    {
      heading: "3 numbers cut off",
      situation: illustrate(
        "Imagine you had these options for 8, 15, 16 and 17 in the grid.",
        row(8, possible(3, 5), possible(4, 4)),
        row(15, possible(3, 5), possible(1, 15)),
        row(16, possible(4, 4), possible(1, 15), possible(1, 16)),
        row(17, possible(1, 16), possible(8, 9)),
      ),
      steps: [
        illustrate(
          "Now try 17 with 72. That takes 17 away from 16.",
          row(17, tried(8, 9)),
          row(16, possible(4, 4), possible(1, 15), wrong(1, 16)),
        ),
        illustrate(
          "8, 15 and 16 still have two options each, so nothing looks wrong. " +
            "But they only have each other now, and one of them would be " +
            "left over. So you can rule out 17 with 72.",
          row(17, possible(1, 16), wrong(8, 9)),
        ),
      ],
    },
    {
      heading: "5 numbers cut off",
      introduction: [
        "Five numbers are harder to spot than three, so it helps to follow " +
          "the options round. Start with a number that has just lost an " +
          "option, and go to each partner it has left. Then go to each of " +
          "their partners, and so on.",
        "When you stop finding new numbers, count the ones you've been to. " +
          "If it's an odd number, you can rule out the pair you tried.",
      ],
      situation: illustrate(
        "Imagine you had these options for 8, 11, 15, 16, 17 and 30 in the " +
          "grid.",
        row(8, possible(3, 5), possible(4, 4)),
        row(11, possible(3, 8), possible(5, 6)),
        row(15, possible(3, 5), possible(1, 15)),
        row(16, possible(4, 4), possible(1, 15), possible(1, 16)),
        row(17, possible(1, 16), possible(2, 15)),
        row(30, possible(5, 6), possible(2, 15)),
      ),
      steps: [
        illustrate(
          "Now try 11 with 24. That takes 11 away from 30.",
          row(11, tried(3, 8)),
          row(30, wrong(5, 6), possible(2, 15)),
        ),
        illustrate(
          "Follow the options from 30. That takes you to 17, then 16, then 8 " +
            "and 15, and after that there's nowhere new to go.",
          gridNumbers(30, 17, 16, 8, 15),
        ),
        illustrate(
          "That's five numbers with only each other, so you can rule out 11 " +
            "with 24.",
          row(11, wrong(3, 8), possible(5, 6)),
        ),
      ],
    },
    {
      heading: "7 numbers cut off",
      introduction: [
        "With seven, the counting is the same. But most of the numbers will " +
          "still have two or three options, so you're unlikely to spot it by " +
          "looking.",
        "It's most worth checking when the pair you try uses a number that " +
          "joins one part of the grid to another. Take that number away, and " +
          "count what's been cut off.",
      ],
      situation: illustrate(
        "Imagine you had these options in the grid.",
        row(8, possible(3, 5), possible(4, 4)),
        row(11, possible(3, 8), possible(5, 6)),
        row(13, possible(3, 10), possible(6, 7)),
        row(15, possible(3, 5), possible(1, 15)),
        row(16, possible(4, 4), possible(1, 15), possible(1, 16)),
        row(17, possible(1, 16), possible(2, 15), possible(3, 14)),
        row(30, possible(5, 6), possible(3, 10), possible(2, 15)),
        row(42, possible(6, 7), possible(3, 14)),
      ),
      steps: [
        illustrate(
          "11 is the only one of these that could pair with a number outside " +
            "the group. Try 11 with 24, and that takes 11 away from 30.",
          row(11, tried(3, 8)),
          row(30, wrong(5, 6), possible(3, 10), possible(2, 15)),
        ),
        illustrate(
          "The other seven numbers still have at least two options each. But " +
            "they've been cut off, and one of them would be left over. So " +
            "you can rule out 11 with 24.",
          row(11, wrong(3, 8), possible(5, 6)),
        ),
      ],
    },
  ],
};

const countingBlanks: TechniqueExplanation = {
  idea: [
    "You might already count the numbers that could fill a few blanks. This " +
      "works the other way round, and counts the blanks that are left for " +
      "the numbers.",
    "Some numbers in the grid will need one of those blanks whichever " +
      "partner they get. Once you've set those blanks aside, you can rule " +
      "out any pair that needs more than you have left.",
    "The more numbers you count, the more blanks you can set aside. That " +
      "means you can use it on bigger gaps too.",
  ],
  examples: [
    {
      heading: "Counting 1 number",
      situation: illustrate(
        "Say you had these options for 10 and 13 in the grid. These two " +
          "blanks were the only place in the bottom strip for a 6, 7 or 8.",
        row(10, possible(2, 8), possible(3, 7)),
        row(13, possible(3, 10), possible(6, 7)),
        line(plain(5), highlightedBlank, highlightedBlank, plain(9)),
      ),
      steps: [
        illustrate(
          "You do not know which option is right for 10 yet, but it will " +
            "need one of the blanks either way.",
          line(plain(5), used(null), highlightedBlank, plain(9)),
        ),
        thirteenNeedsTwoBlanks,
      ],
    },
    {
      heading: "Counting 2–3 numbers",
      introduction: [
        "Each number only takes up a little room, but two or three of them " +
          "together can nearly fill a gap.",
        "Now that you're adding numbers up, make sure you do not count the " +
          "same pair twice. The safest way is to only count sums, or only " +
          "count products, because two of the same kind can never pair with " +
          "each other.",
      ],
      situation: illustrate(
        "Say you had these options for 10, 11 and 13 in the grid. These " +
          "three blanks were the only place in the bottom strip for a 6, 7 " +
          "or 8.",
        row(10, possible(2, 8), possible(3, 7)),
        row(11, possible(3, 8), possible(4, 7)),
        row(13, possible(3, 10), possible(6, 7)),
        line(
          plain(5),
          highlightedBlank,
          highlightedBlank,
          highlightedBlank,
          plain(9),
        ),
      ),
      steps: [
        illustrate(
          "10 and 11 are both sums, so you can count them both. Each one " +
            "needs a 7 or an 8, which takes up two of the blanks.",
          line(plain(5), used(null), used(null), highlightedBlank, plain(9)),
        ),
        thirteenNeedsTwoBlanks,
      ],
    },
    {
      heading: "Counting 4 or more numbers",
      introduction: [
        "With this many to count, it's worth working through them in order.",
        "Choose some blanks that are next to each other, and go through the " +
          "sums. Count each one that will need a blank there whichever " +
          "option is right. If a number will need two blanks, count both. " +
          "Then do the same with the products.",
        "If either count nearly fills the blanks, look for a pair that needs " +
          "more than you have left.",
      ],
      situation: illustrate(
        "Say you had these options for 9, 10, 11, 12 and 13 in the grid. " +
          "These five blanks were the only place in the bottom strip for a " +
          "6, 7 or 8.",
        row(9, possible(2, 7), possible(3, 6)),
        row(10, possible(2, 8), possible(3, 7)),
        row(11, possible(3, 8), possible(4, 7)),
        row(12, possible(4, 8), possible(5, 7)),
        row(13, possible(3, 10), possible(6, 7)),
        line(
          plain(5),
          highlightedBlank,
          highlightedBlank,
          highlightedBlank,
          highlightedBlank,
          highlightedBlank,
          plain(9),
        ),
      ),
      steps: [
        illustrate(
          "9, 10, 11 and 12 are all sums, and every option they have needs " +
            "one of the blanks. So that's four blanks taken.",
          line(
            plain(5),
            used(null),
            used(null),
            used(null),
            used(null),
            highlightedBlank,
            plain(9),
          ),
        ),
        thirteenNeedsTwoBlanks,
      ],
    },
  ],
};

const colouring: TechniqueExplanation = {
  idea: [
    "Colouring is for numbers that are down to two options, in the grid or " +
      "in the bottom strip. Whichever option you choose for one number " +
      "decides the next, which can decide another, and so on.",
    "That means the whole group can only go one of two ways. If one of them " +
      "would not work, it must be the other. And if another pair would not " +
      "work with either, you can rule that pair out.",
    "It can help to give each way its own colour.",
    "You can start with just two or three pairs. If the last number you " +
      "reach has one other option, you can carry on from there, and the " +
      "group keeps growing. The more pairs there are, the more each way uses " +
      "up, so there's more for other pairs to clash with.",
  ],
  examples: [
    {
      heading: "2–3 pairs",
      situation: illustrate(
        "Imagine you had these options for 9 and 10 in the grid. The bottom " +
          "strip only had one 2 and one 7, and nothing else in the grid " +
          "could use the 7.",
        row(9, possible(2, 7), possible(4, 5)),
        row(10, possible(2, 8), possible(3, 7), possible(4, 6)),
      ),
      steps: [
        illustrate(
          "Either 9 uses the 7 or 10 does, so there are only two ways this " +
            "can go.",
          heading("Way 1"),
          row(9, possible(2, 7)),
          heading("Way 2"),
          row(9, possible(4, 5)),
          row(10, possible(3, 7)),
        ),
        illustrate(
          "Now look at 10 with 16, which needs the 2. Way 1 has already used " +
            "it, and way 2 gives 10 a different partner. So you can rule it " +
            "out.",
          row(10, wrong(2, 8), possible(3, 7), possible(4, 6)),
        ),
      ],
    },
    {
      heading: "4–5 pairs",
      introduction: [
        "This starts from the same 9, but goes one number further. Some of " +
          "the links might go through the grid and others through the bottom " +
          "strip, so check both when you're looking for the next one.",
        "Once you have your two ways, look at both ends. A pair can clash " +
          "with one end in way 1 and the other end in way 2, even if those " +
          "ends look unrelated.",
      ],
      situation: illustrate(
        "Imagine you had these options for 9, 21 and 22 in the grid. The " +
          "bottom strip only had one 4 and one 7, and nothing else in the " +
          "grid could use the 7.",
        row(9, possible(2, 7), possible(4, 5)),
        row(21, possible(3, 7), possible(1, 21)),
        row(22, possible(1, 21), possible(2, 20), possible(4, 18)),
      ),
      steps: [
        illustrate(
          "The 7 links 9 and 21 together. If 9 uses it, 21 has to pair with " +
            "22. If 9 does not, 21 has to pair with 10.",
          heading("Way 1"),
          row(9, possible(2, 7)),
          row(21, possible(1, 21)),
          heading("Way 2"),
          row(9, possible(4, 5)),
          row(21, possible(3, 7)),
        ),
        illustrate(
          "Now look at 22 with 72. Way 1 gives 22 a different partner, and " +
            "way 2 uses the 4. So you can rule it out.",
          row(22, possible(1, 21), possible(2, 20), wrong(4, 18)),
        ),
      ],
    },
    {
      heading: "6 or more pairs",
      introduction: [
        "This is the same again, but now 22 is down to two options as well, " +
          "so you can carry on through it.",
        "With this many, it's easy to lose track of which way a pair belongs " +
          "to, so note it down as you go. Each time you follow a link, you " +
          "switch to the other way.",
      ],
      situation: illustrate(
        "Imagine you had these options for 9, 13, 21, 22 and 40 in the grid. " +
          "The bottom strip only had one 4 and one 7, and nothing else in " +
          "the grid could use the 7.",
        row(9, possible(2, 7), possible(4, 5)),
        row(13, possible(3, 10), possible(4, 9), possible(5, 8)),
        row(21, possible(3, 7), possible(1, 21)),
        row(22, possible(1, 21), possible(2, 20)),
        row(40, possible(5, 8), possible(2, 20)),
      ),
      steps: [
        illustrate(
          "The 7 links 9 to 21. After that, 21 could pair with 22, and 22 " +
            "could pair with 40. If you switch ways at each link, this is " +
            "what you get.",
          heading("Way 1"),
          row(9, possible(2, 7)),
          row(21, possible(1, 21)),
          row(40, possible(5, 8)),
          heading("Way 2"),
          row(9, possible(4, 5)),
          row(21, possible(3, 7)),
          row(40, possible(2, 20)),
        ),
        illustrate(
          "Now look at 13 with 36. Way 1 gives 13 a different partner, and " +
            "way 2 uses the 4. So you can rule it out.",
          row(13, possible(3, 10), wrong(4, 9), possible(5, 8)),
        ),
      ],
    },
  ],
};

const chain: TechniqueExplanation = {
  title: "Chain",
  idea: [
    "This takes One step ahead a little further. You try out a pair, and " +
      "nothing goes wrong straight away, but another number is left with " +
      "only one option.",
    "So put that pair in too, and look again. If something goes wrong now, " +
      "it's still the first pair that you can rule out, because the second " +
      "one only followed from it.",
    "If nothing has gone wrong yet, you can keep going for as long as " +
      "there's another number with only one option. However long the chain " +
      "gets, it's always the first pair that you're testing.",
  ],
  examples: [
    {
      heading: "One-pair chain",
      situation: illustrate(
        "Imagine you had these options for 10, 11 and 13 in the grid, and " +
          "the bottom strip only had one 4.",
        row(10, possible(2, 8), possible(4, 6)),
        row(11, possible(3, 8), possible(5, 6)),
        row(13, possible(3, 10), possible(4, 9)),
      ),
      steps: [
        illustrate(
          "Now try 10 with 24, which would use the 4. Without 24, 11 has to " +
            "pair with 30.",
          row(10, tried(4, 6)),
          row(11, wrong(3, 8), tried(5, 6)),
        ),
        illustrate(
          "That leaves nothing for 13, because 30 has gone and 36 needs the " +
            "4 as well. So you can rule out 10 with 24.",
          row(13, wrong(3, 10), wrong(4, 9)),
          row(10, possible(2, 8), wrong(4, 6)),
        ),
      ],
    },
    {
      heading: "Two-pair chain",
      introduction: [
        "This has one more link. After the pair you try, there are two more " +
          "that have to go in before something goes wrong.",
        "As you go, keep track of what each pair uses up in the bottom strip " +
          "as well as in the grid. What goes wrong at the end is often down " +
          "to a number that you used right at the start.",
      ],
      ...explainChainExample(chainLinks.slice(0, 2), {
        gridNumber: 17,
        taken: [3, 14],
        needsFour: [4, 13],
      }),
    },
    {
      heading: "Three pairs or more",
      introduction: [
        "By now, the hard part is choosing where to start. Look for a pair " +
          "that leaves another number with only one option straight away, or " +
          "one that uses something a lot of other pairs need. In this " +
          "example, that's the only 4 in the bottom strip.",
        "Most chains this long lead nowhere, so check that there's nothing " +
          "simpler left first. If a chain stops and nothing has gone wrong, " +
          "that does not mean the pair you tried is right. It just means you " +
          "cannot tell yet, so go back to where you started and try a " +
          "different one.",
        "It helps to write the pairs down in order, along with the numbers " +
          "they use up. If something goes wrong, you can look back through " +
          "the list and check that each pair really was the only option.",
      ],
      ...explainChainExample(chainLinks, {
        gridNumber: 23,
        taken: [3, 20],
        needsFour: [4, 19],
      }),
    },
  ],
};

/** There is one for each row of the difficulty table, in the same order. Techniques that build on each other share one. */
export const techniqueExplanations: Record<string, TechniqueExplanation> = {
  "Only pair for a grid number: only ever one partner": onlyPairForGridNumber,
  "Only pair for a grid number: the rest are ruled out": onlyPairForGridNumber,
  "Bottom strip fit: the rest visibly don't fit": bottomStripFit,
  "Only pair for a grid number: repeated number": onlyPairForGridNumber,
  "Only pair for a bottom strip number": {
    idea: [
      "Start with a number in the bottom strip, and look for a pair that " +
        "could use it.",
      "If you can only find one pair that could use it, you know that pair " +
        "must be the right one.",
    ],
    examples: [
      {
        situation: illustrate(
          "Imagine you had these options for 9, 10 and 11 in the grid, and " +
            "this 7 in the bottom strip. Nothing else in the grid could use " +
            "the 7.",
          row(9, possible(3, 6), possible(4, 5)),
          row(10, possible(3, 7), possible(4, 6)),
          row(11, possible(3, 8), possible(5, 6)),
          line(plain(5), highlighted(7), plain(8)),
        ),
        steps: [
          illustrate(
            "Look through the options for one that needs a 7. The only one " +
              "is 10 with 21.",
            row(10, possible(3, 7)),
          ),
          illustrate(
            "Something has to use the 7, so 10 must pair with 21.",
            row(10, right(3, 7), wrong(4, 6)),
          ),
        ],
      },
    ],
  },
  "Only pair for a blank": onlyPairForBlank,
  "One step ahead": oneStepAhead,
  "Closed group of 2": closedGroup,
  "Only pair for a blank: several blanks": onlyPairForBlank,
  "Closed group of 3": closedGroup,
  "One step ahead: several blanks can't be filled": oneStepAhead,
  "Closed group of 4": closedGroup,
  "Odd group: leaves 3": oddGroup,
  "Counting blanks: 1 other number": countingBlanks,
  "No room across several gaps": bottomStripFit,
  "Colouring: 2–3 pairs": colouring,
  "Eight sums and eight products": {
    idea: [
      "There are eight pairs, so the grid always has eight sums and eight " +
        "products. Once you've worked out all eight of one kind, everything " +
        "else must be the other kind.",
      "That's useful for a number that could be either, because it rules out " +
        "all of its options of the wrong kind.",
    ],
    examples: [
      {
        situation: illustrate(
          "Imagine you had these options for 12 in the grid, and you'd " +
            "worked out that these eight numbers had to be products.",
          row(12, possible(3, 4), possible(5, 7)),
          grid(14, 20, 21, 24, 30, 32, 35, 42),
        ),
        steps: [
          illustrate(
            "12 would be a product if it paired with 7, but a sum if it " +
              "paired with 35.",
          ),
          illustrate(
            "You already have all eight products, so it has to be a sum. " +
              "That rules out 7.",
            row(12, wrong(3, 4), possible(5, 7)),
          ),
        ],
      },
    ],
  },
  "One-pair chain": chain,
  "Loop of 4": {
    idea: [
      "When you find a closed group of 2, check its partners as well. If " +
        "they can only pair with the same two numbers, all four are in a " +
        "loop. That means there are only two ways to pair them up.",
      "Compare what each way needs from the bottom strip. If one of them " +
        "would not fit, it must be the other, so you get two pairs at once.",
    ],
    examples: [
      {
        situation: illustrate(
          "Imagine you had these options for 13 and 17 in the grid. Nothing " +
            "else could pair with 30 or 42, and the bottom strip only had " +
            "room for one 3.",
          ...thirteenAndSeventeen,
        ),
        steps: [
          illustrate(
            "That gives you two ways to pair up all four.",
            ...twoWaysForThirteenAndSeventeen,
          ),
          illustrate(
            "Way 1 needs two 3s, and there's only room for one. So it has to " +
              "be way 2.",
            heading("Way 1"),
            row(13, wrong(3, 10)),
            row(17, wrong(3, 14)),
            heading("Way 2"),
            row(13, right(6, 7)),
            row(17, right(2, 15)),
          ),
        ],
      },
    ],
  },
  "Two grid numbers together": {
    idea: [
      "A number with a few options might not rule anything out by itself, " +
        "but two of them together can.",
      "Pick two numbers in the grid with only a couple of options each, and " +
        "go through every way of pairing them both up. Leave out any that " +
        "clash with each other. If another pair would not work with any of " +
        "the ways that are left, you can rule it out.",
      "Look for two numbers that need the same parts of the bottom strip, " +
        "because those are the ones that clash.",
    ],
    examples: [
      {
        situation: illustrate(
          "Imagine you had these options for 9, 10 and 13 in the grid. The " +
            "bottom strip only had one 5, one 7 and one 8.",
          row(9, possible(2, 7), possible(4, 5)),
          row(10, possible(2, 8), possible(3, 7)),
          row(13, possible(3, 10), possible(5, 8)),
        ),
        steps: [
          illustrate(
            "There's only one 7, so 14 and 21 cannot both be used. Whichever " +
              "way it goes, you'll need at least one of these.",
            row(9, possible(4, 5)),
            row(10, possible(2, 8)),
          ),
          illustrate(
            "Now look at 13 with 40, which needs the 5 and the 8. At least " +
              "one of them will always be gone, so you can rule it out.",
            row(13, possible(3, 10), wrong(5, 8)),
          ),
        ],
      },
    ],
  },
  "Counting blanks: 2–3 other numbers": countingBlanks,
  "Colouring: 4–5 pairs": colouring,
  "Odd group: leaves 5": oddGroup,
  "Two-pair chain": chain,
  "Counting blanks: 4+ other numbers": countingBlanks,
  "Colouring: 6+ pairs": colouring,
  "Odd group: leaves 7": oddGroup,
  "Three-pair chain": chain,
  "Four-pair chain": chain,
  "Separate cases": {
    idea: [
      "Sometimes a chain stops before anything goes wrong, because every " +
        "number you could go to next still has two or three options.",
      "You do not have to give up on it. Pick one of those numbers, and " +
        "carry on with each of its options in turn, as if each was a chain " +
        "of its own. If they all go wrong, you can rule out the pair you " +
        "started with.",
      "Remember to go back to the same place before you try the next option, " +
        "so you do not mix up what each one uses.",
    ],
    examples: [
      {
        situation: illustrate(
          "Imagine you had these options for 11, 13, 14 and 17 in the grid, " +
            "and the bottom strip only had one 3 and one 7.",
          row(11, possible(3, 8), possible(5, 6)),
          row(13, possible(3, 10), possible(5, 8), possible(6, 7)),
          row(14, possible(4, 10), possible(5, 9)),
          row(17, possible(3, 14), possible(7, 10)),
        ),
        steps: [
          illustrate(
            "Now try 14 with 40. That takes 40 away from 13, which could " +
              "still go two ways.",
            row(14, tried(4, 10)),
            row(13, possible(3, 10), wrong(5, 8), possible(6, 7)),
          ),
          illustrate(
            "If 13 pairs with 30, that also uses the 3, which leaves nothing " +
              "for 11.",
            row(13, tried(3, 10)),
            row(11, wrong(3, 8), wrong(5, 6)),
          ),
          illustrate(
            "If 13 pairs with 42, that also uses the 7, which leaves nothing " +
              "for 17.",
            row(13, tried(6, 7)),
            row(17, wrong(3, 14), wrong(7, 10)),
          ),
          illustrate(
            "Both ways go wrong, so you can rule out 14 with 40.",
            row(14, wrong(4, 10), possible(5, 9)),
          ),
        ],
      },
    ],
  },
  "Longer chain": chain,
};

type ChainLink = {
  gridNumber: number;
  /** The option that the pair before it rules out. */
  taken: [number, number];
  onlyOption: [number, number];
};

type EndOfChain = {
  gridNumber: number;
  taken: [number, number];
  needsFour: [number, number];
};

/** Every chain starts by trying 10 with 24, and goes wrong because that uses the only 4 in the line. */
function explainChainExample(links: ChainLink[], end: EndOfChain): Example {
  const gridNumbers = [
    10,
    ...links.map(({ gridNumber }) => gridNumber),
    end.gridNumber,
  ].map(String);
  const [takenPartner, partnerThatNeedsFour] = [end.taken, end.needsFour].map(
    ([smaller, larger]) =>
      findPartnerNumber(end.gridNumber, { smaller, larger }),
  );
  return {
    situation: illustrate(
      `Imagine you had these options for ${joinWords(gridNumbers, "and")} in ` +
        "the grid, and the bottom strip only had one 4.",
      row(10, possible(2, 8), possible(4, 6)),
      ...links.map(({ gridNumber, taken, onlyOption }) =>
        row(gridNumber, possible(...taken), possible(...onlyOption)),
      ),
      row(end.gridNumber, possible(...end.taken), possible(...end.needsFour)),
    ),
    steps: [
      illustrate(
        "Now try 10 with 24, which would use the 4. From there, each pair " +
          "takes a partner away from the next number, which leaves it with " +
          "one option.",
        row(10, tried(4, 6)),
        ...links.map(({ gridNumber, taken, onlyOption }) =>
          row(gridNumber, wrong(...taken), tried(...onlyOption)),
        ),
      ),
      illustrate(
        `That leaves nothing for ${end.gridNumber}, because ${takenPartner} ` +
          `has gone, and ${partnerThatNeedsFour} needs the 4 that you used ` +
          "at the start. So you can rule out 10 with 24.",
        row(end.gridNumber, wrong(...end.taken), wrong(...end.needsFour)),
        row(10, possible(2, 8), wrong(4, 6)),
      ),
    ],
  };
}

/** Leaves out whatever follows a colon, which only tells apart techniques that share a name. */
export function shortenTechniqueName(name: string): string {
  return name.split(":")[0];
}

function illustrate(text: string, ...pictures: Picture[]): IllustratedText {
  return { text, pictures };
}

function row(gridNumber: number, ...partners: PicturedPartner[]): Picture {
  return { kind: "row", gridNumber, partners };
}

function line(...entries: PicturedEntry[]): Picture {
  return { kind: "line", entries };
}

/** Draws whole rows of the grid, with four numbers in each. */
function grid(...numbers: number[]): Picture {
  return { kind: "grid", numbers };
}

/** Draws numbers from the grid that are not next to each other in it. */
function gridNumbers(...numbers: number[]): Picture {
  return { kind: "gridNumbers", numbers };
}

function heading(text: string): Picture {
  return { kind: "heading", text };
}

function possible(smaller: number, larger: number): PicturedPartner {
  return { pair: { smaller, larger }, state: "possible" };
}

function tried(smaller: number, larger: number): PicturedPartner {
  return { pair: { smaller, larger }, state: "tried" };
}

function right(smaller: number, larger: number): PicturedPartner {
  return { pair: { smaller, larger }, state: "right" };
}

function wrong(smaller: number, larger: number): PicturedPartner {
  return { pair: { smaller, larger }, state: "wrong" };
}

function plain(number: number | null): PicturedEntry {
  return { number, state: "plain" };
}

function highlighted(number: number | null): PicturedEntry {
  return { number, state: "highlighted" };
}

function used(number: number | null): PicturedEntry {
  return { number, state: "used" };
}
