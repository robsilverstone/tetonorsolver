declare global {
  interface Window {
    /** This comes from GoatCounter's script, and is missing if that is blocked or has not loaded yet. */
    goatcounter?: { count?: (event: GoatCounterEvent) => void };
  }
}

type GoatCounterEvent = {
  path: string;
  title: string;
  referrer: string;
  event: true;
  /** Counts every event, and not only each person's first one. */
  no_session: boolean;
};

const namesSent = new Set<string>();

/** Counts something that a player did, every time they do it. */
export function countEveryUse(name: string): void {
  sendEvent(name, true);
}

/** Counts something only once for each person, who GoatCounter remembers for 8 hours. */
export function countFirstUse(name: string): void {
  // GoatCounter would ignore any more of these, so this saves sending them.
  if (!namesSent.has(name)) {
    sendEvent(name, false);
  }
}

function sendEvent(name: string, countsEveryUse: boolean): void {
  const count = window.goatcounter?.count;
  if (count === undefined) {
    return;
  }
  namesSent.add(name);
  count({
    path: name.toLowerCase(),
    title: name.toLowerCase(),
    // Only visits need to say which website the player came from.
    referrer: "",
    event: true,
    no_session: countsEveryUse,
  });
}
