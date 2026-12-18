import { useState } from "react";
import type { FormEvent } from "react";
import { updateCurrentUserPassword } from "../lib/auth";
import { getAuthErrorMessage } from "../app/authErrors";

export interface ResetPasswordPageProps {
  onOpenLogin: () => void;
  onOpenTimer: () => void;
}

export function ResetPasswordPage({ onOpenLogin, onOpenTimer }: ResetPasswordPageProps) {
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (password.length < 6) {
      setStatus("error");
      setStatusMessage("パスワードは6文字以上にしてください。");
      return;
    }

    if (password !== passwordConfirm) {
      setStatus("error");
      setStatusMessage("確認用パスワードが一致していません。");
      return;
    }

    setIsSubmitting(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      await updateCurrentUserPassword(password);
      setStatus("success");
      setStatusMessage("パスワードを変更しました。次回から新しいパスワードでログインできます。");
      setPassword("");
      setPasswordConfirm("");
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="app-shell auth-page">
      <header className="app-header auth-header">
        <div>
          <p className="eyebrow">アカウント</p>
          <h1>パスワード再設定</h1>
        </div>
        <div className="header-actions">
          <button className="ghost-button" type="button" onClick={onOpenLogin}>
            ログインへ
          </button>
          <button className="primary-button" type="button" onClick={onOpenTimer}>
            計測へ戻る
          </button>
        </div>
      </header>

      <section className="auth-card" aria-label="パスワード再設定フォーム">
        <div>
          <p className="eyebrow">パスワード再設定</p>
          <h2>新しいパスワード</h2>
          <p className="auth-lead">
            再設定メールのリンクから開いた状態で、新しいパスワードを入力してください。
          </p>
        </div>

        {status !== "idle" && (
          <div className={`feedback-status feedback-status-${status}`} role="status">
            {statusMessage}
          </div>
        )}

        <form className="feedback-form" onSubmit={handleSubmit}>
          <label>
            新しいパスワード
            <input
              required
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={password}
              placeholder="6文字以上"
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          <label>
            新しいパスワード 確認
            <input
              required
              type="password"
              minLength={6}
              autoComplete="new-password"
              value={passwordConfirm}
              placeholder="もう一度入力"
              onChange={(event) => setPasswordConfirm(event.target.value)}
            />
          </label>

          <div className="feedback-actions">
            <button className="primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "変更中..." : "パスワードを変更"}
            </button>
            <button className="ghost-button" type="button" onClick={onOpenLogin}>
              ログインへ
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
