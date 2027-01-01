import { useEffect, useState } from "preact/hooks";

/** The stylesheet uses the same width to put everything for solving on the right of the puzzle. */
const wideScreen = window.matchMedia("(min-width: 62rem)");

/** Says whether there is room for everything to the right of the puzzle, and keeps up if the window changes size. */
export function useIsWideScreen(): boolean {
  const [isWide, setIsWide] = useState(wideScreen.matches);
  useEffect(() => {
    const update = () => setIsWide(wideScreen.matches);
    wideScreen.addEventListener("change", update);
    return () => wideScreen.removeEventListener("change", update);
  }, []);
  return isWide;
}
