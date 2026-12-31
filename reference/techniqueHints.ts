import type { SolvingStep } from '../deductiveSolver.ts';

const whatIfYouTriedIt = 'If you tried each pair in turn, what would it do to the other numbers?';

/**
 * A question for each technique, which points the player towards it without giving the answer away. There is
 * none for 'Line fit', because the table already disables pairs with no room in the line.
 */
export const questionsByTechnique: Record<string, string> = {
  'Only pair for a grid number': 'What could this pair with?',
  'Only pair for a line number': 'Which pairs could use this number?',
  'Only pair for a blank': 'Which pairs have a number that could go here?',
  'Eight sums and eight products': 'How many of the grid numbers can only be sums, or only products?',
  'Closed group': 'Do any grid numbers share the same few partners?',
  'Line number claims a grid number': 'Does the line need any of the grid numbers for something else?',
  'Grid number claims a line number': 'Do any other pairs need the same places in the line?',
  'Counting blanks': 'How much space in the line will the other grid numbers need?',
  'Odd group': 'Could any pair leave another number with no partner?',
  Loop:
    'Some grid numbers have only two possible partners each, and lead from one to another in a loop. ' +
    'A loop like that can only be solved in two ways. Can you find it, and would both ways fit in the line?',
  'Two grid numbers together': 'Do any two other grid numbers have only a few ways to pair up?',
  Colouring: 'Are there other numbers with only two possible partners?',
  'One step ahead': whatIfYouTriedIt,
  'One step ahead with a technique': whatIfYouTriedIt,
  'One-pair chain': whatIfYouTriedIt,
  'One-pair chain with a technique': whatIfYouTriedIt,
  'Two-pair chain': whatIfYouTriedIt,
  'Two-pair chain with a technique': whatIfYouTriedIt,
  'Three-pair chain': whatIfYouTriedIt,
  'Three-pair chain with a technique': whatIfYouTriedIt,
};

/** Asks about the highlighted part of the puzzle, and about the first thing that has to be ruled out. */
export function chooseQuestions(stepsToNextPair: SolvingStep[]): string[] {
  const techniqueNames = stepsToNextPair.map(({ techniqueName }) => techniqueName);
  const lastTechnique = techniqueNames[techniqueNames.length - 1];
  const earlierTechniques = techniqueNames.slice(0, -1);
  return [lastTechnique, ...earlierTechniques.slice(0, 1)].map((name) => questionsByTechnique[name]);
}
