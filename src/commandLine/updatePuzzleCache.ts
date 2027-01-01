import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { difficulties } from "../puzzle/difficulty.ts";
import type { Difficulty } from "../puzzle/difficulty.ts";
import type { Puzzle } from "../puzzle/puzzle.ts";
import {
  buildPuzzle,
  HIGHEST_LINE_NUMBER,
  LOWEST_BIG_NUMBER,
  LOWEST_GRID_NUMBER,
  LOWEST_NUMBER_WITH_GAP_LIMIT,
  SHARE_THAT_CAN_REPEAT,
  SHARE_WITH_ONE_BIG_NUMBER,
  SMALLEST_BIG_NUMBER_GAP,
} from "../puzzle/puzzleBuilder.ts";
import { MOST_STAGES_AT_ONCE } from "../logic/solvingStage.ts";
import { eliminatingTechniques } from "../logic/techniques/allTechniques.ts";
import { placingRatings } from "../logic/techniques/placing.ts";
import type { PuzzleCache } from "../website/solving/cachedPuzzles.ts";

const CACHE_FILE = new URL(
  "../website/solving/puzzleCache.json",
  import.meta.url,
);

const PUZZLES_PER_DIFFICULTY = 100;

/** Builds puzzles for the website to keep. A difficulty is left alone unless its rules have changed. */
function updateCache(): void {
  const cache = readCache();
  for (const difficulty of difficulties) {
    const { name } = difficulty;
    const rulesFingerprint = createRulesFingerprint(difficulty);
    if (cache[name]?.rulesFingerprint === rulesFingerprint) {
      console.log(`${name}: the stored puzzles are up to date.`);
      continue;
    }
    cache[name] = { rulesFingerprint, puzzles: buildPuzzles(difficulty) };
    // Saving after each difficulty means that stopping early does not lose them all.
    writeFileSync(CACHE_FILE, `${JSON.stringify(cache)}\n`);
  }
}

function readCache(): PuzzleCache {
  return existsSync(CACHE_FILE)
    ? JSON.parse(readFileSync(CACHE_FILE, "utf8"))
    : {};
}

/** Changes whenever the rules for a difficulty do, so that puzzles built to the old rules can be spotted. */
function createRulesFingerprint(difficulty: Difficulty): string {
  const techniques = [...placingRatings, ...eliminatingTechniques];
  const rules = {
    difficulty,
    techniques: techniques.map(({ name, level }) => ({ name, level })),
    highestLineNumber: HIGHEST_LINE_NUMBER,
    lowestGridNumber: LOWEST_GRID_NUMBER,
    shareThatCanRepeat: SHARE_THAT_CAN_REPEAT,
    shareWithOneBigNumber: SHARE_WITH_ONE_BIG_NUMBER,
    smallestBigNumberGap: SMALLEST_BIG_NUMBER_GAP,
    lowestBigNumber: LOWEST_BIG_NUMBER,
    lowestNumberWithGapLimit: LOWEST_NUMBER_WITH_GAP_LIMIT,
    mostStagesAtOnce: MOST_STAGES_AT_ONCE,
    puzzleCount: PUZZLES_PER_DIFFICULTY,
  };
  return createHash("md5").update(JSON.stringify(rules)).digest("hex");
}

function buildPuzzles(difficulty: Difficulty): Puzzle[] {
  const puzzles: Puzzle[] = [];
  while (puzzles.length < PUZZLES_PER_DIFFICULTY) {
    puzzles.push(buildPuzzle({ difficulty }));
    if (puzzles.length % 10 === 0) {
      console.log(
        `${difficulty.name}: built ${puzzles.length} of ` +
          `${PUZZLES_PER_DIFFICULTY} puzzles.`,
      );
    }
  }
  return puzzles;
}

updateCache();
