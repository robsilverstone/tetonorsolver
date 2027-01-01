import { CloseButton } from "./CloseButton.tsx";

type PanelHeaderProps = {
  title: string;
  onClose: () => void;
};

export function PanelHeader({ title, onClose }: PanelHeaderProps) {
  return (
    <div class="panel-header">
      <h2>{title}</h2>
      <CloseButton label="Close" onClick={onClose} />
    </div>
  );
}
