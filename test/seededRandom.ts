import type { RandomSource } from "../src/puzzle/puzzleBuilder.ts";

/** Produces the same sequence every time, so that tests are repeatable. */
export function createSeededRandom(seed: number): RandomSource {
  const modulus = 2147483647;
  let value = seed;
  return () => {
    value = (value * 48271) % modulus;
    return value / modulus;
  };
}
