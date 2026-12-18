import { TUTORIAL_STEPS } from "../helpContent";

export interface HelpButtonProps {
  label: string;
  onClick: () => void;
}

export function HelpButton({ label, onClick }: HelpButtonProps) {
  return (
    <button className="help-button" type="button" aria-label={label} title={label} onClick={onClick}>
      ?
    </button>
  );
}

export interface ImageIconButtonProps {
  label: string;
  source: string;
  onClick: () => void;
  badgeCount?: number;
  isActive?: boolean;
  tone?: "default" | "friend" | "chat";
}

export function ImageIconButton({
  label,
  source,
  onClick,
  badgeCount = 0,
  isActive = false,
  tone = "default",
}: ImageIconButtonProps) {
  const hasBadge = badgeCount > 0;

  return (
    <button
      className={`image-icon-button image-icon-button-${tone}${isActive ? " image-icon-button-active" : ""}`}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isActive ? true : undefined}
      onClick={onClick}
    >
      <img src={source} alt="" aria-hidden="true" />
      {hasBadge && (
        <span className="notification-badge" aria-label={`未読通知 ${badgeCount}件`}>
          {badgeCount > 99 ? "99+" : badgeCount}
        </span>
      )}
    </button>
  );
}

export interface TutorialDialogProps {
  onClose: () => void;
  onOpenHelp: () => void;
}

export function TutorialDialog({ onClose, onOpenHelp }: TutorialDialogProps) {
  return (
    <div className="tutorial-overlay" role="presentation">
      <section
        className="tutorial-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
      >
        <p className="eyebrow">はじめての方へ</p>
        <h2 id="tutorial-title">最初の使い方</h2>
        <ol className="tutorial-list">
          {TUTORIAL_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="tutorial-actions">
          <button className="ghost-button" type="button" onClick={onOpenHelp}>
            ヘルプを見る
          </button>
          <button className="primary-button" type="button" onClick={onClose}>
            はじめる
          </button>
        </div>
      </section>
    </div>
  );
}
