import {
  BIFURCATION,
  DEAD_END,
  solveByDeduction,
} from "../logic/deductiveSolver.ts";
import type { SolvingStep } from "../logic/deductiveSolver.ts";
import { difficulties } from "../puzzle/difficulty.ts";
import type { Difficulty } from "../puzzle/difficulty.ts";
import { findDifferentPairs, QUICK_CELL_COUNT } from "../puzzle/puzzle.ts";
import type { Puzzle, Solution } from "../puzzle/puzzle.ts";
import { buildPuzzle } from "../puzzle/puzzleBuilder.ts";
import type { BuilderOptions } from "../puzzle/puzzleBuilder.ts";
import { findEveryStage, listTechniqueNames } from "../logic/solvingStage.ts";
import { describeRuledOut } from "../logic/techniques/technique.ts";

const DEFAULT_DIFFICULTY = "Medium";
const CELL_WIDTH = 16;
const BLANK = "_";

const difficultyNames = difficulties.map(({ name }) => name.toLowerCase());

const USAGE = `Usage:
  npm run generate -- [difficulty] [number of blanks]
      Difficulties: ${difficultyNames.join(", ")}.
  npm run solve -- "<16 grid numbers>" \
"<16 bottom strip entries, with ${BLANK} for a blank>"
      A quick puzzle has ${QUICK_CELL_COUNT} of each.`;

function main([command, ...values]: string[]): void {
  if (command === "generate" && values.length <= 2) {
    generate(parseBuilderOptions(values));
  } else if (command === "solve" && values.length === 2) {
    solve(parsePuzzle(values));
  } else {
    console.log(USAGE);
    process.exitCode = 1;
  }
}

function generate(options: BuilderOptions): void {
  const puzzle = buildPuzzle(options);
  const techniqueNames = listTechniqueNames(findEveryStage(puzzle)!);

  console.log(`Difficulty: ${options.difficulty.name}\n`);
  console.log(formatGrid(puzzle.grid.map(String)));
  console.log(`\nBottom strip: ${formatLine(puzzle)}`);
  console.log(`\nTechniques needed (${techniqueNames.length}):`);
  for (const name of techniqueNames) {
    console.log(`  ${name}`);
  }
  console.log(
    `\nTo see the solution:\n  npm run solve -- ` +
      `"${puzzle.grid.join(" ")}" "${formatLine(puzzle)}"`,
  );
}

function solve(puzzle: Puzzle): void {
  const { solutions, steps } = solveByDeduction(puzzle);
  steps.forEach((step, index) => {
    console.log(
      `${"    ".repeat(step.guessDepth)}${index + 1}. ` +
        `${step.techniqueName}: ${describeStep(step)}`,
    );
  });

  console.log(`\nSolutions found: ${solutions.length}`);
  for (const solution of solutions) {
    console.log(`\n${formatGrid(describeSolvedCells(puzzle, solution))}`);
    console.log(`\nBottom strip: ${solution.line.join(" ")}`);
  }
}

function describeStep({
  techniqueName,
  explain,
  placed,
  eliminated,
  placedSoFar,
}: SolvingStep): string {
  if (
    placed.length > 0 ||
    techniqueName === BIFURCATION ||
    techniqueName === DEAD_END
  ) {
    return explain(placed[0]).join(" ");
  }
  const explanations = findDifferentPairs(eliminated).map(
    (pair) =>
      `${describeRuledOut(placedSoFar, [pair])}. ${explain(pair).join(" ")}`,
  );
  return explanations.join(" ");
}

function describeSolvedCells(puzzle: Puzzle, solution: Solution): string[] {
  const descriptions: string[] = [];
  for (const { smaller, larger, sumCell, productCell } of solution.placements) {
    descriptions[sumCell] = `${puzzle.grid[sumCell]} = ${smaller} + ${larger}`;
    descriptions[productCell] =
      `${puzzle.grid[productCell]} = ${smaller} × ${larger}`;
  }
  return descriptions;
}

function formatGrid(cells: string[]): string {
  const rows: string[] = [];
  const gridWidth = cells.length === QUICK_CELL_COUNT ? 3 : 4;
  for (let start = 0; start < cells.length; start += gridWidth) {
    const rowCells = cells.slice(start, start + gridWidth);
    const row = rowCells.map((cell) => cell.padEnd(CELL_WIDTH)).join("");
    rows.push(row.trimEnd());
  }
  return rows.join("\n");
}

function formatLine({ line }: Puzzle): string {
  return line.map((entry) => entry ?? BLANK).join(" ");
}

function parseBuilderOptions([
  difficultyName = DEFAULT_DIFFICULTY,
  blankCount,
]: string[]): BuilderOptions {
  return {
    difficulty: parseDifficulty(difficultyName),
    blankCount:
      blankCount === undefined ? undefined : parseWholeNumber(blankCount),
  };
}

function parsePuzzle([grid, line]: string[]): Puzzle {
  return {
    grid: splitEntries(grid).map(parseWholeNumber),
    line: splitEntries(line).map(parseLineEntry),
  };
}

function splitEntries(text: string): string[] {
  return text.split(/[\s,]+/).filter((entry) => entry !== "");
}

function parseDifficulty(text: string): Difficulty {
  const difficulty = difficulties.find(
    ({ name }) => name.toLowerCase() === text.toLowerCase(),
  );
  if (difficulty === undefined) {
    throw new Error(
      `The difficulty must be one of: ${difficultyNames.join(", ")}.`,
    );
  }
  return difficulty;
}

function parseWholeNumber(text: string): number {
  if (!/^-?\d+$/.test(text)) {
    throw new Error(`"${text}" is not a whole number.`);
  }
  return Number(text);
}

function parseLineEntry(entry: string): number | null {
  return entry === BLANK ? null : parseWholeNumber(entry);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
