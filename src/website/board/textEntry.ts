import type { LineSlot } from "../../puzzle/puzzle.ts";

export const MOST_DIGITS = 3;

/** Keeps the digits, up to the limit. Returns null if there are none. */
export function parseNumberText(text: string): number | null {
  const digits = text
    .replace(/\D/g, "")
    .replace(/^0+/, "")
    .slice(0, MOST_DIGITS);
  return digits === "" ? null : Number(digits);
}

/** Checks whether a number is in the range, or could be once more digits are typed, as 3 could become 30. */
export function couldReachRange(
  number: number,
  { lowest, highest }: LineSlot,
): boolean {
  let smallestResult = number;
  let largestResult = number;
  while (smallestResult < 10 ** MOST_DIGITS) {
    if (smallestResult <= highest && largestResult >= lowest) {
      return true;
    }
    smallestResult = smallestResult * 10;
    largestResult = largestResult * 10 + 9;
  }
  return false;
}

/** Some phone keyboards do not say whether text is being typed or deleted, so then this compares the text. */
export function isDeletion(
  previousText: string,
  text: string,
  inputType: string,
): boolean {
  if (inputType === "insertText") {
    return false;
  }
  const lostItsEnd =
    text.length < previousText.length && previousText.startsWith(text);
  return inputType.startsWith("delete") || lostItsEnd;
}
