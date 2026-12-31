import { findCandidatesWithoutRoom } from "../solverState.ts";
import { capitalise, describeLackOfRoom } from "./technique.ts";
import type { Technique } from "./technique.ts";

/**
 * Rules out pairs that only turn out to have no room once several gaps in the line are weighed up together. Pairs that
 * plainly have no room are gone already.
 */
export function createNoRoomAcrossSeveralGaps(level: number): Technique {
  return {
    name: "No room across several gaps",
    family: "No room across several gaps",
    level,
    *findDeductions(state) {
      const eliminated = findCandidatesWithoutRoom(state);
      if (eliminated.length > 0) {
        yield {
          explain: (pair) => [
            `${capitalise(describeLackOfRoom(state, pair))}.`,
          ],
          placed: [],
          eliminated,
        };
      }
    },
  };
}
