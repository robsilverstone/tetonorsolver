import { Icon } from "./Icon.tsx";

type CloseButtonProps = {
  /** What the cross does, for a screen reader or anyone hovering over it. */
  label: string;
  onClick: () => void;
};

export function CloseButton({ label, onClick }: CloseButtonProps) {
  return (
    <button
      type="button"
      class="close-button"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon name="close" />
    </button>
  );
}
