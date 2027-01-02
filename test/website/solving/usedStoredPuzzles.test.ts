import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  readUsedPositions,
  rememberUsedPosition,
} from "../../../src/website/solving/usedStoredPuzzles.ts";

function replaceStorage(storage: Pick<Storage, "getItem" | "setItem">): void {
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
}

beforeEach(() => {
  const entries = new Map<string, string>();
  replaceStorage({
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  });
});

test("remembers the puzzles of each difficulty separately", () => {
  rememberUsedPosition("Medium", 7);
  rememberUsedPosition("Taxing", 3);
  rememberUsedPosition("Medium", 2);
  assert.deepEqual(readUsedPositions("Medium"), [7, 2]);
  assert.deepEqual(readUsedPositions("Taxing"), [3]);
  assert.deepEqual(readUsedPositions("Difficult"), []);
});

test("starts again when a puzzle comes up for a second time", () => {
  rememberUsedPosition("Medium", 7);
  rememberUsedPosition("Medium", 2);
  rememberUsedPosition("Medium", 7);
  assert.deepEqual(readUsedPositions("Medium"), [7]);
});

test("carries on without them if the browser blocks storage", () => {
  const block = () => {
    throw new Error("Blocked");
  };
  replaceStorage({ getItem: block, setItem: block });
  rememberUsedPosition("Medium", 1);
  assert.deepEqual(readUsedPositions("Medium"), []);
});
