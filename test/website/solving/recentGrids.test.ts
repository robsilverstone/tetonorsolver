import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  readRecentGrids,
  rememberGrid,
} from "../../../src/website/solving/recentGrids.ts";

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

test("there are no recent grids at first", () => {
  assert.deepEqual(readRecentGrids(), []);
});

test("remembers the last two grids, starting with the latest", () => {
  rememberGrid([1]);
  rememberGrid([2]);
  rememberGrid([3]);
  assert.deepEqual(readRecentGrids(), [[3], [2]]);
});

test("carries on without them if the browser blocks storage", () => {
  const block = () => {
    throw new Error("Blocked");
  };
  replaceStorage({ getItem: block, setItem: block });
  rememberGrid([1]);
  assert.deepEqual(readRecentGrids(), []);
});
