import assert from "node:assert/strict";
import { test } from "node:test";
import { difficulties, measureDistance } from "../../src/puzzle/difficulty.ts";

function measure(name: string, levels: number[], techniqueCount = 4): number {
  const difficulty = difficulties.find((each) => each.name === name)!;
  return measureDistance(levels, techniqueCount, difficulty);
}

test("goes from the easiest difficulty to the hardest", () => {
  assert.deepEqual(
    difficulties.map(({ name }) => name),
    ["Quick", "Easy", "Medium", "Difficult", "Taxing", "Mind-bending"],
  );
});

test("the distance is 0 when the steps are just right", () => {
  assert.equal(measure("Easy", [0, 0, 0, 1, 1, 2, 0, 0]), 0);
  assert.equal(measure("Medium", [0, 1, 1, 3, 0, 2, 0, 0]), 0);
  assert.equal(measure("Difficult", [0, 3, 4, 0, 3, 1, 1, 0]), 0);
  assert.equal(measure("Taxing", [1, 5, 3, 4, 3, 0, 0, 0]), 0);
  assert.equal(measure("Mind-bending", [0, 4, 6, 4, 1, 1, 0, 0]), 0);
});

test("the distance counts levels that are missing", () => {
  assert.equal(measure("Difficult", [0, 1, 2, 2, 1, 1, 0, 0]), 3);
  assert.equal(measure("Mind-bending", [0, 4, 6, 3, 1, 1, 0, 0]), 1);
});

test("the distance counts techniques that are missing", () => {
  assert.equal(measure("Easy", [0, 0, 0, 1, 1, 2, 0, 0], 2), 0);
  assert.equal(measure("Easy", [0, 0, 0, 1, 1, 2, 0, 0], 1), 1);
  assert.equal(measure("Medium", [0, 1, 1, 3, 0, 2, 0, 0], 5), 0);
  assert.equal(measure("Medium", [0, 1, 1, 3, 0, 2, 0, 0], 2), 2);
});

test("the distance counts hard steps that there are too many of", () => {
  assert.equal(measure("Easy", [0, 2, 2, 2, 2, 0, 0, 0]), 2);
  assert.equal(measure("Medium", [0, 3, 3, 2, 1, 0, 0, 0]), 1);
  assert.equal(measure("Taxing", [0, 5, 6, 3, 1, 1, 0, 0]), 1);
});

test("the distance counts zeros that there are too many of", () => {
  assert.equal(measure("Easy", [0, 0, 0, 0, 1, 1, 0, 0]), 1);
  assert.equal(measure("Taxing", [0, 5, 3, 1, 0, 0, 0, 0]), 2);
});

test("the distance counts zeros at the start that go on for too long", () => {
  assert.equal(measure("Medium", [0, 0, 0, 3, 2, 1, 1, 0]), 1);
  assert.equal(measure("Easy", [0, 0, 0, 0, 1, 1, 1, 0]), 0);
});
