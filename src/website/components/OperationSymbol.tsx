import type { Operation } from "../board/board.ts";

const symbolPaths: Record<Operation, string> = {
  "+": "M1 7H13M7 1V13",
  "×": "M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5",
};

/** Fonts place + and × at different heights, so the symbol is drawn to keep it centred. */
export function OperationSymbol({ operation }: { operation: Operation }) {
  return (
    <svg class="operation-symbol" viewBox="0 0 14 14" aria-hidden="true">
      <path d={symbolPaths[operation]} />
    </svg>
  );
}
