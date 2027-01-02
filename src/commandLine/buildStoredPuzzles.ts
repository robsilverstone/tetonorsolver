import { once } from "node:events";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { findAllSolutions } from "../puzzle/bruteForceSolver.ts";
import { difficulties } from "../puzzle/difficulty.ts";
import type { Difficulty, PuzzleSource } from "../puzzle/difficulty.ts";
import {
  PACKED_LENGTH,
  packPuzzle,
  unpackPuzzle,
} from "../puzzle/packedPuzzle.ts";
import { buildPuzzle, hasRightDifficulty } from "../puzzle/puzzleBuilder.ts";

type StoredPuzzleFile = {
  puzzleSource: PuzzleSource;
  address: URL;
};

const storedPuzzleFiles: StoredPuzzleFile[] = [
  {
    puzzleSource: "in the page",
    address: new URL("../website/solving/puzzlesInPage.json", import.meta.url),
  },
  {
    puzzleSource: "downloaded",
    address: new URL(
      "../website/solving/downloadedPuzzles.json",
      import.meta.url,
    ),
  },
];

const PUZZLES_PER_DIFFICULTY = 1000;

/** How many puzzles are built at the same time. More would be faster, but would make a laptop hotter. */
const BUILDER_COUNT = 2;

type BuildRequest = {
  difficulty: Difficulty;
  recentGrids: number[][];
};

/**
 * Builds the puzzles that the website stores. It can be stopped at any time, and carries on from there when it next runs.
 * Puzzles that no longer fit their difficulty are replaced.
 */
async function buildStoredPuzzles(): Promise<void> {
  const builders = Array.from(
    { length: BUILDER_COUNT },
    () => new Worker(new URL(import.meta.url)),
  );
  for (const file of storedPuzzleFiles) {
    await fillFile(file, builders);
  }
  await Promise.all(builders.map((builder) => builder.terminate()));
}

async function fillFile(
  { puzzleSource, address }: StoredPuzzleFile,
  builders: Worker[],
): Promise<void> {
  const packedPuzzles = readPackedPuzzles(address);
  for (const difficulty of difficulties) {
    if (difficulty.puzzleSource === puzzleSource) {
      const puzzles = (packedPuzzles[difficulty.name] ?? []).filter(
        (packedPuzzle) => isStillRight(packedPuzzle, difficulty),
      );
      packedPuzzles[difficulty.name] = puzzles;
      console.log(`${difficulty.name}: ${puzzles.length} already stored.`);
      await Promise.all(
        builders.map((builder) =>
          addPuzzles(builder, difficulty, puzzles, () =>
            savePackedPuzzles(address, packedPuzzles),
          ),
        ),
      );
    }
  }
  savePackedPuzzles(address, packedPuzzles);
}

/** Uses one builder to add puzzles until there are enough. Other builders can add to the same puzzles. */
async function addPuzzles(
  builder: Worker,
  difficulty: Difficulty,
  puzzles: string[],
  save: () => void,
): Promise<void> {
  while (puzzles.length < PUZZLES_PER_DIFFICULTY) {
    const request: BuildRequest = {
      difficulty,
      // Avoiding the latest puzzles stops the most common grid numbers from being in too many of them.
      recentGrids: puzzles
        .slice(-difficulty.recentPuzzlesToAvoid)
        .map((packedPuzzle) => unpackPuzzle(packedPuzzle).grid),
    };
    builder.postMessage(request);
    const [packedPuzzle] = (await once(builder, "message")) as [string];
    // The other builder might have added the last puzzle while this one was busy.
    if (
      puzzles.length < PUZZLES_PER_DIFFICULTY &&
      !puzzles.includes(packedPuzzle)
    ) {
      puzzles.push(packedPuzzle);
      save();
      if (puzzles.length % 10 === 0) {
        console.log(
          `${difficulty.name}: ${puzzles.length} of ` +
            `${PUZZLES_PER_DIFFICULTY} stored.`,
        );
      }
    }
  }
}

function buildPackedPuzzle({ difficulty, recentGrids }: BuildRequest): string {
  const puzzle = buildPuzzle({ difficulty, recentGrids });
  const [solution] = findAllSolutions(puzzle);
  return packPuzzle(solution.placements, puzzle.line);
}

function isStillRight(packedPuzzle: string, difficulty: Difficulty): boolean {
  const puzzle = unpackPuzzle(packedPuzzle);
  return hasRightDifficulty(puzzle, difficulty);
}

function readPackedPuzzles(address: URL): Record<string, string[]> {
  if (!existsSync(address)) {
    return {};
  }
  const storedPuzzles: Record<string, string> = JSON.parse(
    readFileSync(address, "utf8"),
  );
  return Object.fromEntries(
    Object.entries(storedPuzzles).map(([name, joinedPuzzles]) => [
      name,
      joinedPuzzles.match(new RegExp(`.{${PACKED_LENGTH}}`, "g")) ?? [],
    ]),
  );
}

/** Puzzles are joined together because quotes and commas between them would make the download larger. */
function savePackedPuzzles(
  address: URL,
  packedPuzzles: Record<string, string[]>,
): void {
  const storedPuzzles = Object.fromEntries(
    Object.entries(packedPuzzles).map(([name, puzzles]) => [
      name,
      puzzles.join(""),
    ]),
  );
  writeFileSync(address, `${JSON.stringify(storedPuzzles, null, 2)}\n`);
}

if (isMainThread) {
  await buildStoredPuzzles();
} else {
  parentPort!.on("message", (request: BuildRequest) => {
    parentPort!.postMessage(buildPackedPuzzle(request));
  });
}
