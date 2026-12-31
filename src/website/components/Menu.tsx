import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

type MenuProps = {
  /** What the button that opens the menu shows. */
  buttonContents: ComponentChildren;
  /** Describes the button to a screen reader, if its contents are not enough. */
  buttonLabel?: string;
  /** Names the list of options for a screen reader. */
  label: string;
  className: string;
  isDisabled?: boolean;
  /** The buttons in the menu. Pressing any of them closes it. */
  children: ComponentChildren;
};

/** A button that opens a list of options. */
export function Menu(props: MenuProps) {
  const { buttonContents, buttonLabel, label } = props;
  const { className, isDisabled, children } = props;
  const [isOpen, setIsOpen] = useState(false);
  const menuElement = useRef<HTMLDivElement>(null);
  const mainButton = useRef<HTMLButtonElement>(null);

  // An ordinary effect would only start listening a moment after the list opens.
  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    function closeIfOutside({ target }: PointerEvent) {
      if (!menuElement.current!.contains(target as Node)) {
        setIsOpen(false);
      }
    }
    function closeOnEscape({ key }: KeyboardEvent) {
      if (key === "Escape") {
        setIsOpen(false);
        mainButton.current!.focus();
      }
    }
    // Safari does not focus a button that is clicked, so the menu itself would never hear about the key.
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeIfOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeIfOutside);
    };
  }, [isOpen]);

  return (
    <div class={`menu ${className}`} ref={menuElement}>
      <button
        type="button"
        ref={mainButton}
        disabled={isDisabled}
        aria-label={buttonLabel}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {buttonContents}
      </button>
      {isOpen && (
        <div
          class="menu-options"
          role="group"
          aria-label={label}
          onClick={() => setIsOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}
