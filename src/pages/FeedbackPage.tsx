import { useState } from "react";
import type { FormEvent } from "react";
import type { SolveMode } from "../types";
import { submitFeedbackReport, type FeedbackCategory } from "../lib/feedback";
import { getModeLabel } from "../app/solveDisplay";

export interface FeedbackPageProps {
  currentScramble: string;
  timerMode: SolveMode;
  onBack: () => void;
  onOpenTimer: () => void;
}

export const FEEDBACK_CATEGORY_OPTIONS: Array<{ value: FeedbackCategory; label: string }> = [
  { value: "bug", label: "バグ報告" },
  { value: "request", label: "直してほしいこと / 要望" },
  { value: "other", label: "その他" },
];

export function FeedbackPage({ currentScramble, timerMode, onBack, onOpenTimer }: FeedbackPageProps) {
  const [category, setCategory] = useState<FeedbackCategory>("bug");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (message.trim().length < 5) {
      setStatus("error");
      setStatusMessage("内容をもう少し詳しく書いてください。");
      return;
    }

    setIsSubmitting(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      await submitFeedbackReport({
        category,
        message,
        contact,
        pagePath: "/feedback",
        currentScramble,
        timerMode,
      });
      setStatus("success");
      setStatusMessage("送信しました。ありがとうございます。");
      setMessage("");
      setContact("");
    } catch {
      setStatus("error");
      setStatusMessage(
        "送信できませんでした。時間を置いてもう一度お試しください。",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="app-shell feedback-page" data-testid="recording-feedback-page">
      <header className="app-header feedback-header">
        <div>
          <p className="eyebrow">ご意見</p>
          <h1>意見箱</h1>
        </div>
        <div className="header-actions">
          <button className="ghost-button" type="button" onClick={onBack}>
            戻る
          </button>
          <button className="primary-button" type="button" onClick={onOpenTimer}>
            計測へ戻る
          </button>
        </div>
      </header>

      <section className="feedback-card" aria-label="ご意見フォーム" data-testid="recording-feedback">
        <div>
          <p className="eyebrow">送る</p>
          <h2>バグや直してほしいところを送る</h2>
          <p className="feedback-lead">
            送った内容は管理者だけが読みます。
            返信が必要な場合だけ、連絡先を書いてください。
          </p>
        </div>

        {status !== "idle" && (
          <div className={`feedback-status feedback-status-${status}`} role="status">
            {statusMessage}
          </div>
        )}

        <form className="feedback-form" onSubmit={handleSubmit}>
          <label>
            種類
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value as FeedbackCategory)}
            >
              {FEEDBACK_CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            内容
            <textarea
              required
              maxLength={4000}
              rows={8}
              value={message}
              placeholder="どの画面で、何をしたときに、どうなったかを書いてください。"
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>

          <label>
            連絡先 任意
            <input
              maxLength={240}
              value={contact}
              placeholder="メール、SNS IDなど。返信不要なら空でOK"
              onChange={(event) => setContact(event.target.value)}
            />
          </label>

          <div className="feedback-context" aria-label="送信時の状態">
            <p>
              <span>モード</span>
              <strong>{getModeLabel(timerMode)}</strong>
            </p>
            <p>
              <span>スクランブル</span>
              <strong>{currentScramble}</strong>
            </p>
          </div>

          <div className="feedback-actions">
            <button className="primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "送信中..." : "送信する"}
            </button>
            <button className="ghost-button" type="button" onClick={onBack}>
              キャンセル
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
