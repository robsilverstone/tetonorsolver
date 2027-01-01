import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

type ModalProps = {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
};

const HEADING_ID = "modal-title";

/** Shows something to read, in front of everything else. */
export function Modal({ title, onClose, children }: ModalProps) {
  const closeButton = useRef<HTMLButtonElement>(null);

  // An ordinary effect would only start listening a moment after the modal opens.
  useLayoutEffect(() => {
    const focusedBefore = document.activeElement as HTMLElement | null;
    // Scrolling to the button would hide the start of a long explanation.
    closeButton.current!.focus({ preventScroll: true });
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
      // The button is the only thing in here to move to, and nothing behind the modal can be used yet.
      if (event.key === "Tab") {
        event.preventDefault();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      focusedBefore?.focus();
    };
  }, []);

  return (
    <div class="modal-layer">
      <div class="modal-backdrop" onClick={onClose} />
      <section
        class="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={HEADING_ID}
      >
        <h2 id={HEADING_ID}>{title}</h2>
        {children}
        <div class="modal-footer">
          <button type="button" ref={closeButton} onClick={onClose}>
            Close
          </button>
        </div>
      </section>
    </div>
  );
}
