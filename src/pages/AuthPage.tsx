import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { ThemePreference } from "../types";
import {
  getAuthIdentities,
  linkGoogleIdentity,
  requestPasswordResetEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  updateCurrentUserProfile,
  type AuthIdentity,
  type AuthUser,
} from "../lib/auth";
import { updateMyProfileDetails, type ProfileRow } from "../lib/admin";
import type { CloudImportResult, CloudSyncResult, LocalImportResult } from "../app/appTypes";
import {
  DEFAULT_NETLIFY_MIGRATION_URL,
  DEFAULT_PROFILE_AVATAR_ID,
  FIGMA_UI_TRIAL_ENABLED,
  NETLIFY_MIGRATION_BOOKMARKLET,
  PROFILE_AVATAR_OPTIONS,
  PROFILE_PUBLIC_ID_PATTERN,
  type ProfileAvatarId,
} from "../app/constants";
import { formatBadgeCount } from "../app/navigation";
import { copyTextWithFallback } from "../app/browserHelpers";
import {
  formatProfilePublicIdUnlockDate,
  getAuthIdentityLabel,
  getAuthUserAvatarId,
  getAuthUserDisplayName,
  getAuthUserLabel,
  getAuthUserPublicId,
  getProfileAvatarOption,
  getProfilePublicIdUnlockDate,
  normalizeProfilePublicId,
} from "../app/profile";
import { getAuthErrorMessage } from "../app/authErrors";

export type AuthFormMode = "signIn" | "signUp";

export interface AuthPageProps {
  view: "account" | "settings";
  user: AuthUser | null;
  profile: ProfileRow | null;
  isAdmin: boolean;
  isLoading: boolean;
  isConfigured: boolean;
  themePreference: ThemePreference;
  friendNotificationCount: number;
  chatUnreadCount: number;
  inspectionEnabled: boolean;
  localSolveCount: number;
  onToggleInspection: () => void;
  onBack: () => void;
  onOpenTimer: () => void;
  onOpenAdmin: () => void;
  onOpenSettings: () => void;
  onNavigate: (path: string) => void;
  onThemePreferenceChange: (themePreference: ThemePreference) => void;
  onSignedIn: (message: string) => void;
  onSignedOut: () => void | Promise<void>;
  onExportLocalSolves: () => Promise<void>;
  onImportLocalSolves: (raw: string) => LocalImportResult;
  onUploadLocalSolves: () => Promise<CloudSyncResult>;
  onImportAccountSolves: () => Promise<CloudImportResult>;
  onProfileUpdated: (user: AuthUser, profile: ProfileRow) => void;
}

export function AuthPage({
  view,
  user,
  profile,
  isAdmin,
  isLoading,
  isConfigured,
  themePreference,
  friendNotificationCount,
  chatUnreadCount,
  inspectionEnabled,
  localSolveCount,
  onToggleInspection,
  onBack,
  onOpenTimer,
  onOpenAdmin,
  onOpenSettings,
  onNavigate,
  onThemePreferenceChange,
  onSignedIn,
  onSignedOut,
  onExportLocalSolves,
  onImportLocalSolves,
  onUploadLocalSolves,
  onImportAccountSolves,
  onProfileUpdated,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthFormMode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningInWithGoogle, setIsSigningInWithGoogle] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [authIdentities, setAuthIdentities] = useState<AuthIdentity[]>([]);
  const [isLoadingAuthIdentities, setIsLoadingAuthIdentities] = useState(false);
  const [isLinkingGoogleIdentity, setIsLinkingGoogleIdentity] = useState(false);
  const [accountStatus, setAccountStatus] = useState<"idle" | "success" | "error">("idle");
  const [accountStatusMessage, setAccountStatusMessage] = useState("");
  const [profileDisplayName, setProfileDisplayName] = useState("");
  const [profilePublicId, setProfilePublicId] = useState("");
  const [profileAvatarId, setProfileAvatarId] =
    useState<ProfileAvatarId>(DEFAULT_PROFILE_AVATAR_ID);
  const [profileStatus, setProfileStatus] = useState<"idle" | "success" | "error">("idle");
  const [profileStatusMessage, setProfileStatusMessage] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [importText, setImportText] = useState("");
  const [dataStatus, setDataStatus] = useState<"idle" | "success" | "error">("idle");
  const [dataStatusMessage, setDataStatusMessage] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isUploadingLocalSolves, setIsUploadingLocalSolves] = useState(false);
  const [isImportingAccountSolves, setIsImportingAccountSolves] = useState(false);
  const [netlifyMigrationUrl, setNetlifyMigrationUrl] = useState(DEFAULT_NETLIFY_MIGRATION_URL);
  const [isCopyingMigrationCode, setIsCopyingMigrationCode] = useState(false);
  const hasGoogleIdentity = authIdentities.some((identity) => identity.provider === "google");
  const authIdentityLabel = authIdentities.length > 0
    ? authIdentities.map(getAuthIdentityLabel).join(" / ")
    : "未確認";
  const profileAvatarOption = getProfileAvatarOption(profileAvatarId);
  const isSettingsView = view === "settings";
  const normalizedProfilePublicId = normalizeProfilePublicId(profilePublicId);
  const publicIdUnlockDate = getProfilePublicIdUnlockDate(profile);
  const isPublicIdLocked =
    Boolean(profile?.public_id) &&
    (publicIdUnlockDate ? publicIdUnlockDate.getTime() > Date.now() : false);
  const publicIdHelpText = isPublicIdLocked && publicIdUnlockDate
    ? `変更は${formatProfilePublicIdUnlockDate(publicIdUnlockDate)}以降にできます。`
    : "3〜20文字。英小文字・数字・_ が使えます。変更後3日間は変えられません。";

  useEffect(() => {
    if (!user) {
      setProfileDisplayName("");
      setProfilePublicId("");
      setProfileAvatarId(DEFAULT_PROFILE_AVATAR_ID);
      setProfileStatus("idle");
      setProfileStatusMessage("");
      return;
    }

    setProfileDisplayName(profile?.display_name ?? getAuthUserDisplayName(user));
    setProfilePublicId(profile?.public_id ?? getAuthUserPublicId(user));
    setProfileAvatarId(getAuthUserAvatarId(user));
    setProfileStatus("idle");
    setProfileStatusMessage("");
  }, [profile, user]);

  useEffect(() => {
    let isActive = true;

    if (!user || !isConfigured) {
      setAuthIdentities([]);
      setIsLoadingAuthIdentities(false);
      return () => {
        isActive = false;
      };
    }

    setIsLoadingAuthIdentities(true);
    setAccountStatus("idle");
    setAccountStatusMessage("");

    getAuthIdentities()
      .then((identities) => {
        if (!isActive) {
          return;
        }

        setAuthIdentities(identities);
      })
      .catch(() => {
        if (!isActive) {
          return;
        }

        setAccountStatus("error");
        setAccountStatusMessage("ログイン方法の連携状態を確認できませんでした。");
      })
      .finally(() => {
        if (isActive) {
          setIsLoadingAuthIdentities(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isConfigured, user]);

  const handleSaveProfile = async () => {
    if (!user) {
      setProfileStatus("error");
      setProfileStatusMessage("マイページ編集にはログインが必要です。");
      return;
    }

    const trimmedDisplayName = profileDisplayName.trim();

    if (trimmedDisplayName.length > 40) {
      setProfileStatus("error");
      setProfileStatusMessage("ユーザー名は40文字以内にしてください。");
      return;
    }

    if (normalizedProfilePublicId && !PROFILE_PUBLIC_ID_PATTERN.test(normalizedProfilePublicId)) {
      setProfileStatus("error");
      setProfileStatusMessage("ユーザーIDは3〜20文字の英小文字・数字・_で入力してください。");
      return;
    }

    if (
      isPublicIdLocked &&
      normalizedProfilePublicId !== (profile?.public_id ?? "") &&
      publicIdUnlockDate
    ) {
      setProfileStatus("error");
      setProfileStatusMessage(
        `ユーザーIDは${formatProfilePublicIdUnlockDate(publicIdUnlockDate)}以降に変更できます。`,
      );
      return;
    }

    setIsSavingProfile(true);
    setProfileStatus("idle");
    setProfileStatusMessage("");

    try {
      const nextProfile = await updateMyProfileDetails(
        trimmedDisplayName,
        normalizedProfilePublicId || null,
      );
      const nextUser = await updateCurrentUserProfile(
        trimmedDisplayName,
        profileAvatarId,
        nextProfile.public_id,
      );

      onProfileUpdated(nextUser, nextProfile);
      setProfileStatus("success");
      setProfileStatusMessage("ユーザー名・ユーザーID・アイコンを保存しました。");
    } catch (error) {
      setProfileStatus("error");
      setProfileStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedEmail = email.trim();

    if (!trimmedEmail || password.length < 6) {
      setStatus("error");
      setStatusMessage("メールアドレスと6文字以上のパスワードを入力してください。");
      return;
    }

    setIsSubmitting(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      if (mode === "signIn") {
        const signedInUser = await signInWithEmail(trimmedEmail, password);
        onSignedIn(`${signedInUser ? getAuthUserLabel(signedInUser) : "アカウント"}でログインしました。`);
        return;
      }

      const result = await signUpWithEmail(trimmedEmail, password, displayName);

      if (result.needsEmailConfirmation) {
        setStatus("success");
        setStatusMessage("確認メールを送信しました。メール内のリンクを開くとログインできます。");
        setPassword("");
        return;
      }

      onSignedIn(`${result.user ? getAuthUserLabel(result.user) : "アカウント"}を作成してログインしました。`);
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSigningInWithGoogle(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      await signInWithGoogle();
      setStatus("success");
      setStatusMessage("Googleのログイン画面へ移動しています。");
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
      setIsSigningInWithGoogle(false);
    }
  };

  const handleLinkGoogleIdentity = async () => {
    if (!user) {
      setAccountStatus("error");
      setAccountStatusMessage("Google連携にはログインが必要です。");
      return;
    }

    setIsLinkingGoogleIdentity(true);
    setAccountStatus("idle");
    setAccountStatusMessage("");

    try {
      await linkGoogleIdentity();
      setAccountStatus("success");
      setAccountStatusMessage("Googleの確認画面へ移動しています。");
    } catch (error) {
      setAccountStatus("error");
      setAccountStatusMessage(getAuthErrorMessage(error));
      setIsLinkingGoogleIdentity(false);
    }
  };

  const handleSendPasswordReset = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setStatus("error");
      setStatusMessage("再設定メールを送るメールアドレスを入力してください。");
      return;
    }

    setIsSendingReset(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      await requestPasswordResetEmail(trimmedEmail);
      setStatus("success");
      setStatusMessage("パスワード再設定メールを送信しました。メール内のリンクを開いてください。");
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleExportLocalSolves = async () => {
    setIsExporting(true);
    setDataStatus("idle");
    setDataStatusMessage("");

    try {
      await onExportLocalSolves();
      setDataStatus("success");
      setDataStatusMessage("この端末の履歴データをクリップボードへコピーしました。");
    } catch {
      setDataStatus("error");
      setDataStatusMessage("コピーできませんでした。ブラウザの権限を確認してください。");
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportLocalSolves = () => {
    if (!importText.trim()) {
      setDataStatus("error");
      setDataStatusMessage("読み込む履歴データを貼り付けてください。");
      return;
    }

    setIsImporting(true);
    setDataStatus("idle");
    setDataStatusMessage("");

    try {
      const result = onImportLocalSolves(importText);

      setDataStatus("success");
      setDataStatusMessage(
        `${result.imported}件を読み込みました。追加 ${result.added}件 / 合計 ${result.total}件です。`,
      );
      setImportText("");
    } catch (error) {
      setDataStatus("error");
      setDataStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsImporting(false);
    }
  };

  const handleUploadLocalSolves = async () => {
    setIsUploadingLocalSolves(true);
    setDataStatus("idle");
    setDataStatusMessage("");

    try {
      const result = await onUploadLocalSolves();

      setDataStatus("success");
      setDataStatusMessage(
        `アカウント保存を確認しました。アップロード ${result.uploaded}件 / 保存済み ${result.skipped}件 / 対象 ${result.total}件です。`,
      );
    } catch {
      setDataStatus("error");
      setDataStatusMessage("アカウントへアップロードできませんでした。ログイン状態を確認してください。");
    } finally {
      setIsUploadingLocalSolves(false);
    }
  };

  const handleImportAccountSolves = async () => {
    setIsImportingAccountSolves(true);
    setDataStatus("idle");
    setDataStatusMessage("");

    try {
      const result = await onImportAccountSolves();

      setDataStatus("success");
      setDataStatusMessage(
        `履歴を同期しました。取り込み ${result.added}件 / 読み取り ${result.imported}件 / 対象 ${result.total}件です。`,
      );
    } catch {
      setDataStatus("error");
      setDataStatusMessage("履歴を同期できませんでした。ログイン状態を確認してください。");
    } finally {
      setIsImportingAccountSolves(false);
    }
  };

  const handleCopyMigrationCode = async () => {
    setIsCopyingMigrationCode(true);
    setDataStatus("idle");
    setDataStatusMessage("");

    try {
      await copyTextWithFallback(NETLIFY_MIGRATION_BOOKMARKLET);
      setDataStatus("success");
      setDataStatusMessage(
        "旧版で実行する移行コードをコピーしました。スマホではブックマークのURL欄へ貼り付けて使えます。",
      );
    } catch {
      setDataStatus("error");
      setDataStatusMessage("移行コードをコピーできませんでした。下のコードを手動で選択してコピーしてください。");
    } finally {
      setIsCopyingMigrationCode(false);
    }
  };

  const handleOpenNetlifyMigrationUrl = () => {
    const trimmedUrl = netlifyMigrationUrl.trim();

    if (!trimmedUrl) {
      setDataStatus("error");
      setDataStatusMessage("旧版のURLを入力してください。");
      return;
    }

    try {
      const url = new URL(trimmedUrl);
      window.open(url.href, "_blank", "noopener,noreferrer");
    } catch {
      setDataStatus("error");
      setDataStatusMessage("旧版のURLを https:// から入力してください。");
    }
  };

  return (
    <main className="app-shell auth-page">
      <header className="app-header auth-header">
        <div>
          <p className="eyebrow">{isSettingsView ? "その他" : "アカウント"}</p>
          <h1>{isSettingsView ? "その他" : user ? "マイページ" : "ログイン"}</h1>
        </div>
        {!(FIGMA_UI_TRIAL_ENABLED && isSettingsView) && (
          <div className="header-actions">
            <button className="ghost-button" type="button" onClick={onBack}>
              戻る
            </button>
            <button className="primary-button" type="button" onClick={onOpenTimer}>
              計測へ戻る
            </button>
          </div>
        )}
      </header>

      {isSettingsView && (
        <section
          className="auth-card figma-trial-more-hub"
          aria-label="その他メニュー"
          data-testid="recording-more-page"
        >
          <div className="figma-trial-more-profile">
            <img src={profileAvatarOption.source} alt="" aria-hidden="true" decoding="async" />
            <div>
              <p className="eyebrow">プロフィール</p>
              <h2>{user ? profileDisplayName.trim() || getAuthUserLabel(user) : "ゲスト"}</h2>
              <span>{user ? `ログイン中 / ${localSolveCount}回` : "ログインすると履歴を同期できます"}</span>
            </div>
            <button className="ghost-button" type="button" onClick={() => onNavigate("/login")}>
              {user ? "編集" : "ログイン"}
            </button>
          </div>

          <div className="figma-trial-more-theme" data-testid="recording-theme-settings">
            <div>
              <p className="eyebrow">テーマ</p>
              <h3>テーマ</h3>
              <p>ライト / ダーク / 端末に合わせる</p>
            </div>
            <select
              aria-label="テーマ"
              value={themePreference}
              onChange={(event) => onThemePreferenceChange(event.currentTarget.value as ThemePreference)}
            >
              <option value="dark">ダーク</option>
              <option value="light">ライト</option>
              <option value="system">端末に合わせる</option>
            </select>
          </div>

          <div className="figma-trial-more-theme" data-testid="inspection-settings">
            <div>
              <p className="eyebrow">計測</p>
              <h3>WCA インスペクション（15秒）</h3>
              <p>15秒超〜17秒で+2、17秒超でDNF</p>
            </div>
            <button
              className="inspection-toggle-button"
              type="button"
              aria-pressed={inspectionEnabled}
              onClick={onToggleInspection}
            >
              <strong>{inspectionEnabled ? "オン" : "オフ"}</strong>
            </button>
          </div>

          <div className="figma-trial-more-list">
            {[
              { label: "履歴", description: "全ソルブを確認・削除", path: "/history", badgeCount: 0 },
              { label: "統計・分析", description: "ao5 / ao12 / グラフ", path: "/analysis", badgeCount: 0 },
              { label: "練習", description: "Cross・F2L練習", path: "/practice", badgeCount: 0 },
              {
                label: "フレンド",
                description: "共有・ランキング",
                path: "/friends",
                badgeCount: friendNotificationCount,
              },
              {
                label: "チャット",
                description: "友だちとやり取り",
                path: "/chat",
                badgeCount: chatUnreadCount,
              },
              { label: "ヘルプ", description: "使い方とFAQ", path: "/help", badgeCount: 0 },
              { label: "ご意見", description: "要望を送る", path: "/feedback", badgeCount: 0 },
              ...(isAdmin ? [{ label: "管理", description: "管理者画面", path: "/admin", badgeCount: 0 }] : []),
            ].map((item) => {
              const badgeCount = item.badgeCount ?? 0;

              return (
                <button type="button" key={item.path} onClick={() => onNavigate(item.path)}>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>
                  <span className="figma-trial-more-list-end">
                    {badgeCount > 0 && (
                      <span className="nav-notification-badge" aria-label={`未読通知 ${badgeCount}件`}>
                        {formatBadgeCount(badgeCount)}
                      </span>
                    )}
                    <b aria-hidden="true">›</b>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {!isConfigured ? (
        <section className="auth-card" aria-label="Supabase setup">
          <p className="eyebrow">Setup required</p>
          <h2>Supabaseが未設定です</h2>
          <p className="auth-lead">
            `.env.local` に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定すると、
            メール/パスワードログインを使えます。service_role key はフロントエンドに置かないでください。
          </p>
          <pre className="auth-env-example">
{`VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key`}
          </pre>
        </section>
      ) : user ? (
        isSettingsView ? (
          <section className="auth-card" aria-label="アカウント設定">
            <div>
              <p className="eyebrow">アカウント設定</p>
              <h2>アカウント設定</h2>
              <p className="auth-lead">
                ログイン方法の連携、履歴の移行、ログアウトはここでまとめて管理します。
              </p>
            </div>

            {accountStatus !== "idle" && (
              <div className={`feedback-status feedback-status-${accountStatus}`} role="status">
                {accountStatusMessage}
              </div>
            )}

            <div className="auth-link-panel">
              <div>
                <p className="eyebrow">ログイン方法</p>
                <h3>Googleアカウント連携</h3>
                <p>
                  連携済み:{" "}
                  <strong>{isLoadingAuthIdentities ? "確認中..." : authIdentityLabel}</strong>
                </p>
                <p>
                  今のアカウントにGoogleログインを追加します。連携後はメール/パスワードでもGoogleでも同じ履歴へ入れます。
                </p>
              </div>
              <button
                className={hasGoogleIdentity ? "ghost-button" : "auth-provider-button"}
                type="button"
                onClick={() => void handleLinkGoogleIdentity()}
                disabled={
                  hasGoogleIdentity ||
                  isLoadingAuthIdentities ||
                  isLinkingGoogleIdentity
                }
              >
                <span className="auth-provider-mark" aria-hidden="true">G</span>
                {hasGoogleIdentity
                  ? "Google連携済み"
                  : isLinkingGoogleIdentity
                    ? "Googleへ移動中..."
                    : "Googleアカウントを連携"}
              </button>
            </div>

            <div className="feedback-actions">
              <button className="primary-button" type="button" onClick={onOpenTimer}>
                計測へ戻る
              </button>
              <button className="ghost-button" type="button" onClick={onBack}>
                マイページへ
              </button>
              {isAdmin && (
                <button className="ghost-button" type="button" onClick={onOpenAdmin}>
                  管理者画面
                </button>
              )}
              <button className="ghost-button" type="button" onClick={() => void onSignedOut()}>
                ログアウト
              </button>
            </div>
          </section>
        ) : (
        <section className="auth-card" aria-label="現在のアカウント">
          <p className="eyebrow">ログイン中</p>
          <h2>{getAuthUserLabel(user)}</h2>
          <section className="auth-profile-editor" aria-label="マイページ編集">
            <div className="auth-profile-preview">
              <img src={profileAvatarOption.source} alt="" aria-hidden="true" decoding="async" />
              <div>
                <p className="eyebrow">マイページ</p>
                <h3>{profileDisplayName.trim() || getAuthUserLabel(user)}</h3>
                <span>{profileAvatarOption.label}</span>
                {normalizedProfilePublicId && (
                  <strong className="auth-profile-public-id">@{normalizedProfilePublicId}</strong>
                )}
              </div>
            </div>

            {profileStatus !== "idle" && (
              <div className={`feedback-status feedback-status-${profileStatus}`} role="status">
                {profileStatusMessage}
              </div>
            )}

            <label className="auth-profile-name">
              ユーザー名
              <input
                maxLength={40}
                value={profileDisplayName}
                placeholder="例: しんた"
                onChange={(event) => setProfileDisplayName(event.currentTarget.value)}
              />
            </label>

            <label className="auth-profile-name">
              ユーザーID
              <div className="auth-profile-id-input">
                <span>@</span>
                <input
                  autoCapitalize="none"
                  autoComplete="off"
                  disabled={isPublicIdLocked}
                  inputMode="text"
                  maxLength={20}
                  pattern="[a-z0-9_]{3,20}"
                  value={profilePublicId}
                  placeholder="例: shinta1123"
                  onChange={(event) =>
                    setProfilePublicId(event.currentTarget.value.trim().toLowerCase())
                  }
                />
              </div>
              <small>{publicIdHelpText}</small>
            </label>

            <div className="auth-avatar-picker" aria-label="アイコンを選択">
              {PROFILE_AVATAR_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  aria-pressed={profileAvatarId === option.id}
                  onClick={() => setProfileAvatarId(option.id)}
                >
                  <img src={option.source} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>

            <div className="feedback-actions">
              <button
                className="primary-button"
                type="button"
                onClick={() => void handleSaveProfile()}
                disabled={isSavingProfile}
              >
                {isSavingProfile ? "保存中..." : "マイページを保存"}
              </button>
            </div>
          </section>
          <div className="auth-account-panel">
            <p>
              <span>ユーザーID</span>
              <strong>{profile?.public_id ? `@${profile.public_id}` : "未設定"}</strong>
            </p>
            <p>
              <span>メールアドレス</span>
              <strong>{user.email ?? "未設定"}</strong>
            </p>
            <p>
              <span>管理ID</span>
              <strong>{user.id}</strong>
            </p>
          </div>
          <p className="auth-lead">
            ログイン中は、この端末の履歴をアカウントへ自動保存し、
            アカウント履歴も履歴画面へ自動表示します。
          </p>
          <div className="feedback-actions">
            <button className="primary-button" type="button" onClick={onOpenTimer}>
              計測へ戻る
            </button>
            <button className="ghost-button" type="button" onClick={onOpenSettings}>
              設定を開く
            </button>
            {isAdmin && (
              <button className="ghost-button" type="button" onClick={onOpenAdmin}>
                管理者画面
              </button>
            )}
          </div>
        </section>
        )
      ) : (
        <section className="auth-card" aria-label="ログインフォーム">
          <div>
            <p className="eyebrow">アカウント</p>
            <h2>{mode === "signIn" ? "メールでログイン" : "新規アカウント作成"}</h2>
            <p className="auth-lead">
              未ログインでもタイマーは今まで通り使えます。ログインすると、新しい記録をクラウドにも保存します。
            </p>
          </div>

          {isLoading && (
            <div className="feedback-status" role="status">
              ログイン状態を確認しています。
            </div>
          )}

          {status !== "idle" && (
            <div className={`feedback-status feedback-status-${status}`} role="status">
              {statusMessage}
            </div>
          )}

          <div className="auth-mode-toggle" aria-label="ログイン切り替え">
            <button
              type="button"
              aria-pressed={mode === "signIn"}
              onClick={() => setMode("signIn")}
            >
              ログイン
            </button>
            <button
              type="button"
              aria-pressed={mode === "signUp"}
              onClick={() => setMode("signUp")}
            >
              新規登録
            </button>
          </div>

          <div className="auth-provider-actions" aria-label="外部ログイン">
            <button
              className="auth-provider-button"
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={isSigningInWithGoogle || isSubmitting}
            >
              <span className="auth-provider-mark" aria-hidden="true">G</span>
              {isSigningInWithGoogle ? "Googleへ移動中..." : "Googleで続ける"}
            </button>
          </div>

          <div className="auth-separator" aria-hidden="true">
            <span />
            <strong>または</strong>
            <span />
          </div>

          <form className="feedback-form" onSubmit={handleSubmit}>
            {mode === "signUp" && (
              <label>
                表示名 任意
                <input
                  autoComplete="nickname"
                  maxLength={80}
                  value={displayName}
                  placeholder="例: しんた"
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>
            )}

            <label>
              メールアドレス
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                placeholder="you@example.com"
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>

            <label>
              パスワード
              <input
                required
                type="password"
                minLength={6}
                autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                value={password}
                placeholder="6文字以上"
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>

            <div className="feedback-actions">
              <button className="primary-button" type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? mode === "signIn"
                    ? "ログイン中..."
                    : "登録中..."
                  : mode === "signIn"
                    ? "ログインする"
                    : "登録する"}
              </button>
              {mode === "signIn" && (
                <button
                  className="ghost-button"
                  type="button"
                  onClick={() => void handleSendPasswordReset()}
                  disabled={isSendingReset || !email.trim()}
                >
                  {isSendingReset ? "送信中..." : "パスワード再設定"}
                </button>
              )}
              <button className="ghost-button" type="button" onClick={onBack}>
                キャンセル
              </button>
            </div>
          </form>
        </section>
      )}

      {isSettingsView && (
      <section className="auth-card auth-data-card" aria-label="端末データの移動">
        <div>
          <p className="eyebrow">データの移動</p>
          <h2>端末の履歴を移す</h2>
          <p className="auth-lead">
            この端末の履歴は {localSolveCount} 件です。ログイン中は自動でアカウントと同期します。
            書き出し/読み込みは、別端末へ手動で移したいときに使えます。
          </p>
        </div>

        {dataStatus !== "idle" && (
          <div className={`feedback-status feedback-status-${dataStatus}`} role="status">
            {dataStatusMessage}
          </div>
        )}

        <div className="auth-data-actions">
          <button
            className="ghost-button"
            type="button"
            onClick={() => void handleExportLocalSolves()}
            disabled={isExporting || localSolveCount === 0}
          >
            {isExporting ? "コピー中..." : "この端末の履歴を書き出す"}
          </button>
          <button
            className="primary-button"
            type="button"
            onClick={() => void handleUploadLocalSolves()}
            disabled={!user || isUploadingLocalSolves || localSolveCount === 0}
          >
            {isUploadingLocalSolves ? "保存中..." : "この端末の履歴をアカウントへ保存"}
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={() => void handleImportAccountSolves()}
            disabled={!user || isImportingAccountSolves}
          >
            {isImportingAccountSolves ? "同期中..." : "履歴を今すぐ同期"}
          </button>
        </div>

        <section className="auth-migration-panel" aria-label="旧版からの履歴移行">
          <div>
            <p className="eyebrow">旧版（Netlify）からの引っ越し</p>
            <h3>旧版の履歴を取り出す</h3>
            <p>
              旧版を更新できなくても、同じスマホ/PCで旧版を開ければ履歴をコピーできます。
              コピー後、この画面の貼り付け欄へ入れて読み込んでください。
            </p>
          </div>
          <div className="auth-migration-steps">
            <p className="eyebrow">やること</p>
            <ol>
              <li>この画面で「移行コードをコピー」を押します。</li>
              <li>「旧版を開く」で昔のページを開きます。</li>
              <li>旧版で移行コードを実行して、履歴データをコピーします。</li>
              <li>この画面へ戻り、「別端末の履歴データを貼り付け」へ貼ります。</li>
              <li>「貼り付けた履歴を読み込む」を押すと、ログイン中ならアカウントにも保存されます。</li>
            </ol>
          </div>
          <div className="auth-migration-actions">
            <button
              className="ghost-button"
              type="button"
              onClick={() => void handleCopyMigrationCode()}
              disabled={isCopyingMigrationCode}
            >
              {isCopyingMigrationCode ? "コピー中..." : "移行コードをコピー"}
            </button>
            <label className="auth-migration-url">
              旧版のURL
              <input
                type="url"
                value={netlifyMigrationUrl}
                placeholder={DEFAULT_NETLIFY_MIGRATION_URL}
                onChange={(event) => setNetlifyMigrationUrl(event.currentTarget.value)}
              />
            </label>
            <button
              className="ghost-button"
              type="button"
              onClick={handleOpenNetlifyMigrationUrl}
            >
              旧版を開く
            </button>
          </div>
          <details className="auth-migration-help">
            <summary>スマホでの使い方</summary>
            <ol>
              <li>移行コードをコピーします。</li>
              <li>ブラウザでブックマークを1つ作り、URL欄を移行コードに置き換えます。</li>
              <li>旧版を開いた状態で、そのブックマークを押します。</li>
              <li>コピーされた履歴を下の欄へ貼り付けて読み込みます。</li>
            </ol>
          </details>
          <label className="auth-migration-code">
            移行コード
            <textarea readOnly rows={3} value={NETLIFY_MIGRATION_BOOKMARKLET} />
          </label>
        </section>

        <label className="auth-import-field">
          別端末の履歴データを貼り付け
          <textarea
            rows={7}
            value={importText}
            placeholder='{"app":"cube-split-timer","version":1,"solves":[...]}'
            onChange={(event) => setImportText(event.target.value)}
          />
        </label>

        <div className="feedback-actions">
          <button
            className="primary-button"
            type="button"
            onClick={handleImportLocalSolves}
            disabled={isImporting || !importText.trim()}
          >
            {isImporting ? "読み込み中..." : "貼り付けた履歴を読み込む"}
          </button>
          <button
            className="ghost-button"
            type="button"
            onClick={() => setImportText("")}
            disabled={!importText}
          >
            クリア
          </button>
        </div>
      </section>
      )}
    </main>
  );
}
