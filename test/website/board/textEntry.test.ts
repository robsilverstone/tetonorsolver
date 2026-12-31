import assert from "node:assert/strict";
import { test } from "node:test";
import {
  couldReachRange,
  isDeletion,
  parseNumberText,
} from "../../../src/website/board/textEntry.ts";

test("keeps up to three digits of a number", () => {
  assert.equal(parseNumberText("7"), 7);
  assert.equal(parseNumberText("1234"), 123);
  assert.equal(parseNumberText("a1b-2."), 12);
  assert.equal(parseNumberText("007"), 7);
  assert.equal(parseNumberText("0"), null);
  assert.equal(parseNumberText(""), null);
});

test(
  "recognises numbers that could still fit once more " + "digits are typed",
  () => {
    const afterTen = { lowest: 10, highest: Infinity };
    assert.equal(couldReachRange(3, afterTen), true);
    assert.equal(couldReachRange(10, afterTen), true);

    const betweenTenAnd24 = { lowest: 10, highest: 24 };
    assert.equal(couldReachRange(1, betweenTenAnd24), true);
    assert.equal(couldReachRange(2, betweenTenAnd24), true);
    assert.equal(couldReachRange(3, betweenTenAnd24), false);
    assert.equal(couldReachRange(25, betweenTenAnd24), false);

    assert.equal(couldReachRange(1, { lowest: 150, highest: 160 }), true);
    assert.equal(couldReachRange(14, { lowest: 150, highest: 160 }), false);
    assert.equal(couldReachRange(99, { lowest: 999, highest: Infinity }), true);
    assert.equal(
      couldReachRange(998, { lowest: 999, highest: Infinity }),
      false,
    );
  },
);

test("recognises deleting, even from keyboards that do not report it", () => {
  assert.equal(isDeletion("15", "1", "deleteContentBackward"), true);
  assert.equal(isDeletion("15", "1", "insertCompositionText"), true);
  assert.equal(isDeletion("1", "15", "insertText"), false);
  assert.equal(isDeletion("15", "7", "insertText"), false);
  assert.equal(isDeletion("15", "1", "insertText"), false);
});
