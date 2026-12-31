import type { TargetedInputEvent } from "preact";
import type { LineSlot } from "../../puzzle/puzzle.ts";
import type { Operation } from "../board/board.ts";
import { OperationSymbol } from "./OperationSymbol.tsx";
import {
  couldReachRange,
  isDeletion,
  MOST_DIGITS,
  parseNumberText,
} from "../board/textEntry.ts";

type EntryProps<Value> = {
  value: Value | null;
  label: string;
  className: string;
  isReadOnly: boolean;
  isDisabled?: boolean;
  onType: (value: Value) => void;
  onDelete: (value: Value | null) => void;
  onSelect: () => void;
  onLeave?: () => void;
};

type NumberInputProps = EntryProps<number> & {
  /** Anything that could not end up in this range is refused. */
  range?: LineSlot;
};

type EntryInputProps<Value> = EntryProps<Value> & {
  parseText: (text: string, previousValue: Value | null) => Value | null;
  inputMode: "numeric" | "text";
  pattern?: string;
  maxLength?: number;
};

export function NumberInput({ range, ...props }: NumberInputProps) {
  function parseText(text: string): number | null {
    const number = parseNumberText(text);
    const isRefused =
      number !== null && range !== undefined && !couldReachRange(number, range);
    return isRefused ? null : number;
  }

  // This brings up a keypad with only numbers. Older iPhones need the pattern as well.
  return (
    <EntryInput
      {...props}
      parseText={parseText}
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={MOST_DIGITS}
    />
  );
}

type OperationButtonProps = {
  value: Operation | null;
  label: string;
  className: string;
  isReadOnly: boolean;
  isDisabled: boolean;
  onChange: (value: Operation | null) => void;
  onSelect: () => void;
};

/** Each press moves on from blank to +, then to ×, then back to blank. */
export function OperationButton(props: OperationButtonProps) {
  const { value, label, className, isReadOnly, isDisabled } = props;
  const { onChange, onSelect } = props;

  function handleClick() {
    onSelect();
    if (!isReadOnly) {
      onChange(findNextOperation(value));
    }
  }

  return (
    <button
      type="button"
      class={className}
      aria-label={`${label}: ${value ?? "blank"}`}
      disabled={isDisabled}
      onClick={handleClick}
    >
      {value !== null && <OperationSymbol operation={value} />}
    </button>
  );
}

function findNextOperation(operation: Operation | null): Operation | null {
  if (operation === null) {
    return "+";
  }
  return operation === "+" ? "×" : null;
}

function EntryInput<Value extends number>(props: EntryInputProps<Value>) {
  const {
    value,
    label,
    className,
    isReadOnly,
    isDisabled,
    onType,
    onDelete,
    onSelect,
    onLeave,
    parseText,
  } = props;
  const shownText = toText(value);
  const fitClass = shownText.length === MOST_DIGITS ? "most-digits" : "";

  function handleInput({
    currentTarget,
    inputType,
  }: TargetedInputEvent<HTMLInputElement>) {
    const typedText = currentTarget.value;
    const newValue = parseText(typedText, value);
    // Preact does not redraw an input whose value stays the same, so anything rejected is removed here.
    currentTarget.value = toText(newValue);
    if (newValue === null || isDeletion(shownText, typedText, inputType)) {
      onDelete(newValue);
    } else {
      onType(newValue);
    }
  }

  return (
    <input
      type="text"
      class={`${className} ${fitClass}`}
      value={shownText}
      aria-label={label}
      readOnly={isReadOnly}
      disabled={isDisabled}
      inputMode={props.inputMode}
      pattern={props.pattern}
      maxLength={props.maxLength}
      autoComplete="off"
      autoCapitalize="off"
      onInput={handleInput}
      onFocus={onSelect}
      onClick={onSelect}
      onBlur={onLeave}
    />
  );
}

function toText(value: number | Operation | null): string {
  return value === null ? "" : String(value);
}
