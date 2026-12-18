import { useEffect, useState } from "react";
import type { AuthUser } from "../../lib/auth";
import { getFriendPublicProfile, type FriendPublicProfile } from "../../lib/friends";
import { formatTime } from "../../lib/time";
import { PROFILE_PUBLIC_ID_PATTERN } from "../../app/constants";
import { getProfileAvatarOption } from "../../app/profile";
import { getAuthErrorMessage } from "../../app/authErrors";

export interface FriendProfilePageProps {
  user: AuthUser | null;
  isConfigured: boolean;
  publicId: string;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenFriends: () => void;
  onOpenChatThread: (publicId: string) => void;
}

export function formatProfileTime(value: number | null): string {
  return value === null ? "--" : formatTime(value);
}

export function FriendProfilePage({
  user,
  isConfigured,
  publicId,
  onBack,
  onOpenLogin,
  onOpenFriends,
  onOpenChatThread,
}: FriendProfilePageProps) {
  const [profile, setProfile] = useState<FriendPublicProfile | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isConfigured || !user) {
      setProfile(null);
      return;
    }

    if (!PROFILE_PUBLIC_ID_PATTERN.test(publicId)) {
      setProfile(null);
      setStatus("error");
      setMessage("ユーザーIDの形式が正しくありません。");
      return;
    }

    let isDisposed = false;

    setStatus("loading");
    setMessage("プロフィールを読み込んでいます。");

    getFriendPublicProfile(publicId)
      .then((nextProfile) => {
        if (!isDisposed) {
          setProfile(nextProfile);
          setStatus("idle");
          setMessage("");
        }
      })
      .catch((error) => {
        if (!isDisposed) {
          setProfile(null);
          setStatus("error");
          setMessage(getAuthErrorMessage(error));
        }
      });

    return () => {
      isDisposed = true;
    };
  }, [isConfigured, publicId, user]);

  const avatarOption = getProfileAvatarOption(profile?.avatarId);
  const displayName = profile?.displayName?.trim() || profile?.publicId || "キューブ仲間";

  return (
    <main className="app-shell friend-profile-page">
      <header className="app-header friends-header">
        <div>
          <p className="eyebrow">フレンドのプロフィール</p>
          <h1>プロフィール</h1>
        </div>
        <div className="header-actions">
          <button className="ghost-button" type="button" onClick={onBack}>
            フレンドへ
          </button>
          <button className="primary-button" type="button" onClick={onOpenFriends}>
            一覧を見る
          </button>
        </div>
      </header>

      {!isConfigured ? (
        <section className="friends-card">
          <p className="eyebrow">準備中</p>
          <h2>この機能は今は使えません</h2>
          <p>この機能は今は使えません。</p>
        </section>
      ) : !user ? (
        <section className="friends-card">
          <p className="eyebrow">ログインが必要です</p>
          <h2>ログインすると見られます</h2>
          <p>フレンドのプロフィールを見るにはログインが必要です。</p>
          <div className="feedback-actions">
            <button className="primary-button" type="button" onClick={onOpenLogin}>
              ログインへ
            </button>
          </div>
        </section>
      ) : status === "loading" ? (
        <section className="friends-card">
          <p className="eyebrow">読み込み中</p>
          <h2>読み込み中</h2>
          <p>{message}</p>
        </section>
      ) : status === "error" ? (
        <section className="friends-card">
          <p className="eyebrow">エラー</p>
          <h2>プロフィールを表示できません</h2>
          <p>{message}</p>
        </section>
      ) : profile ? (
        <section className="friend-profile-card">
          <div className="friend-profile-hero">
            <img src={avatarOption.source} alt="" aria-hidden="true" />
            <div>
              <p className="eyebrow">プレイヤー</p>
              <h2>{displayName}</h2>
              <p>{profile.publicId ? `@${profile.publicId}` : "ID未設定"}</p>
            </div>
          </div>

          <div className="friend-profile-stats">
            <div>
              <span>最速タイム</span>
              <strong>{formatProfileTime(profile.bestMs)}</strong>
            </div>
            <div>
              <span>今日の最速</span>
              <strong>{formatProfileTime(profile.todayBestMs)}</strong>
            </div>
          </div>

          {profile.publicId && (
            <button
              className="primary-button friend-profile-chat-button"
              type="button"
              onClick={() => onOpenChatThread(profile.publicId ?? "")}
            >
              チャットを開く
            </button>
          )}
        </section>
      ) : (
        <section className="friends-card">
          <p className="eyebrow">プロフィール</p>
          <h2>プロフィールがありません</h2>
          <p>もう一度フレンド一覧から開いてください。</p>
        </section>
      )}
    </main>
  );
}
