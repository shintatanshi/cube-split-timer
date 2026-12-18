import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { AuthUser } from "../../lib/auth";
import {
  deleteFriendConnection,
  getFriendConnections,
  markFriendRequestNotificationsSeen,
  respondFriendRequest,
  sendFriendRequest,
  type FriendConnection,
} from "../../lib/friends";
import { PROFILE_PUBLIC_ID_PATTERN } from "../../app/constants";
import { getAuthErrorMessage } from "../../app/authErrors";
import { getFriendConnectionDisplayName, normalizeFriendPublicId } from "../../app/social";
import { FriendConnectionRow } from "./FriendConnectionRow";

export interface FriendsPageProps {
  user: AuthUser | null;
  isConfigured: boolean;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenTimer: () => void;
  onOpenFriendProfile: (publicId: string) => void;
  onFriendActivity: () => void;
}

export function FriendsPage({
  user,
  isConfigured,
  onBack,
  onOpenLogin,
  onOpenTimer,
  onOpenFriendProfile,
  onFriendActivity,
}: FriendsPageProps) {
  const [connections, setConnections] = useState<FriendConnection[]>([]);
  const [friendPublicId, setFriendPublicId] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);

  const loadConnections = useCallback(async () => {
    if (!isConfigured || !user) {
      setConnections([]);
      return;
    }

    setStatus("loading");
    setStatusMessage("フレンド情報を読み込んでいます。");

    try {
      const nextConnections = await getFriendConnections();

      setConnections(nextConnections);
      if (
        nextConnections.some(
          (connection) =>
            connection.direction === "incoming" &&
            connection.status === "pending" &&
            connection.seenAt === null,
        )
      ) {
        await markFriendRequestNotificationsSeen();
        onFriendActivity();
      }
      setStatus("idle");
      setStatusMessage("");
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    }
  }, [isConfigured, onFriendActivity, user]);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  const incomingRequests = connections.filter(
    (connection) => connection.direction === "incoming" && connection.status === "pending",
  );
  const outgoingRequests = connections.filter(
    (connection) => connection.direction === "outgoing" && connection.status === "pending",
  );
  const acceptedFriends = connections.filter(
    (connection) => connection.direction === "friend" && connection.status === "accepted",
  );

  const handleSendRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedPublicId = normalizeFriendPublicId(friendPublicId);

    if (!PROFILE_PUBLIC_ID_PATTERN.test(normalizedPublicId)) {
      setStatus("error");
      setStatusMessage("追加するユーザーIDは3〜20文字の英小文字・数字・_で入力してください。");
      return;
    }

    setIsSendingRequest(true);
    setStatus("idle");
    setStatusMessage("");

    try {
      const connection = await sendFriendRequest(normalizedPublicId);

      setFriendPublicId("");
      setStatus("success");
      setStatusMessage(
        connection.direction === "friend"
          ? `@${connection.publicId ?? normalizedPublicId} とフレンドになりました。`
          : `@${connection.publicId ?? normalizedPublicId} にフレンド申請を送りました。`,
      );
      await loadConnections();
      onFriendActivity();
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleRespondRequest = async (connection: FriendConnection, accept: boolean) => {
    setBusyConnectionId(connection.requestId);
    setStatus("idle");
    setStatusMessage("");

    try {
      await respondFriendRequest(connection.requestId, accept);
      setStatus("success");
      setStatusMessage(
        accept
          ? `${getFriendConnectionDisplayName(connection)} とフレンドになりました。`
          : `${getFriendConnectionDisplayName(connection)} の申請を拒否しました。`,
      );
      await loadConnections();
      onFriendActivity();
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setBusyConnectionId(null);
    }
  };

  const handleDeleteConnection = async (connection: FriendConnection) => {
    setBusyConnectionId(connection.requestId);
    setStatus("idle");
    setStatusMessage("");

    try {
      await deleteFriendConnection(connection.requestId);
      setStatus("success");
      setStatusMessage(
        connection.direction === "outgoing"
          ? `${getFriendConnectionDisplayName(connection)} への申請を取り消しました。`
          : `${getFriendConnectionDisplayName(connection)} をフレンドから削除しました。`,
      );
      await loadConnections();
      onFriendActivity();
    } catch (error) {
      setStatus("error");
      setStatusMessage(getAuthErrorMessage(error));
    } finally {
      setBusyConnectionId(null);
    }
  };

  return (
    <main className="app-shell friends-page">
      <header className="app-header friends-header">
        <div>
          <p className="eyebrow">フレンド</p>
          <h1>フレンド</h1>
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

      {!isConfigured ? (
        <section className="friends-card">
          <p className="eyebrow">準備中</p>
          <h2>この機能は今は使えません</h2>
          <p>この機能は今は使えません。</p>
        </section>
      ) : !user ? (
        <section className="friends-card">
          <p className="eyebrow">ログインが必要です</p>
          <h2>ログインすると使えます</h2>
          <p>ユーザーIDでフレンド申請を送り、承認された相手を一覧で管理できます。</p>
          <div className="feedback-actions">
            <button className="primary-button" type="button" onClick={onOpenLogin}>
              ログインへ
            </button>
          </div>
        </section>
      ) : (
        <>
          <section className="friends-card friends-add-card">
            <div>
              <p className="eyebrow">フレンド追加</p>
              <h2>@ユーザーIDで申請</h2>
              <p>
                マイページで設定したユーザーIDを入力してください。
                例: <strong>@shinta1123</strong>
              </p>
            </div>

            {status !== "idle" && (
              <div
                className={`feedback-status${status === "loading" ? "" : ` feedback-status-${status}`}`}
                role="status"
              >
                {statusMessage}
              </div>
            )}

            <form className="friends-add-form" onSubmit={handleSendRequest}>
              <label>
                フレンドID
                <div className="auth-profile-id-input">
                  <span>@</span>
                  <input
                    autoCapitalize="none"
                    autoComplete="off"
                    inputMode="text"
                    maxLength={20}
                    pattern="[a-z0-9_]{3,20}"
                    value={friendPublicId}
                    placeholder="例: taro_123"
                    onChange={(event) =>
                      setFriendPublicId(normalizeFriendPublicId(event.currentTarget.value))
                    }
                  />
                </div>
              </label>
              <button
                className="primary-button"
                type="submit"
                disabled={isSendingRequest || !friendPublicId.trim()}
              >
                {isSendingRequest ? "送信中..." : "申請を送る"}
              </button>
            </form>
          </section>

          <section className="friends-card">
            <div className="friends-section-head">
              <div>
                <p className="eyebrow">届いた申請</p>
                <h2>届いた申請</h2>
              </div>
              <span>{incomingRequests.length}件</span>
            </div>

            {incomingRequests.length === 0 ? (
              <p className="friends-empty">届いているフレンド申請はありません。</p>
            ) : (
              <div className="friends-list">
                {incomingRequests.map((connection) => (
                  <FriendConnectionRow
                    connection={connection}
                    key={connection.requestId}
                    onOpenProfile={onOpenFriendProfile}
                  >
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => void handleRespondRequest(connection, true)}
                      disabled={busyConnectionId === connection.requestId}
                    >
                      承認
                    </button>
                    <button
                      className="ghost-button"
                      type="button"
                      onClick={() => void handleRespondRequest(connection, false)}
                      disabled={busyConnectionId === connection.requestId}
                    >
                      拒否
                    </button>
                  </FriendConnectionRow>
                ))}
              </div>
            )}
          </section>

          <section className="friends-card">
            <div className="friends-section-head">
              <div>
                <p className="eyebrow">フレンド一覧</p>
                <h2>フレンド一覧</h2>
              </div>
              <button className="ghost-button" type="button" onClick={() => void loadConnections()}>
                更新
              </button>
            </div>

            {acceptedFriends.length === 0 ? (
              <p className="friends-empty">まだフレンドはいません。</p>
            ) : (
              <div className="friends-list">
                {acceptedFriends.map((connection) => (
                  <FriendConnectionRow
                    connection={connection}
                    key={connection.requestId}
                    onOpenProfile={onOpenFriendProfile}
                  >
                    <button
                      className="ghost-button"
                      type="button"
                      onClick={() => void handleDeleteConnection(connection)}
                      disabled={busyConnectionId === connection.requestId}
                    >
                      {busyConnectionId === connection.requestId ? "削除中..." : "削除"}
                    </button>
                  </FriendConnectionRow>
                ))}
              </div>
            )}
          </section>

          <section className="friends-card">
            <div className="friends-section-head">
              <div>
                <p className="eyebrow">送信中</p>
                <h2>送信中の申請</h2>
              </div>
              <span>{outgoingRequests.length}件</span>
            </div>

            {outgoingRequests.length === 0 ? (
              <p className="friends-empty">送信中のフレンド申請はありません。</p>
            ) : (
              <div className="friends-list">
                {outgoingRequests.map((connection) => (
                  <FriendConnectionRow
                    connection={connection}
                    key={connection.requestId}
                    onOpenProfile={onOpenFriendProfile}
                  >
                    <button
                      className="ghost-button"
                      type="button"
                      onClick={() => void handleDeleteConnection(connection)}
                      disabled={busyConnectionId === connection.requestId}
                    >
                      {busyConnectionId === connection.requestId ? "取消中..." : "取り消す"}
                    </button>
                  </FriendConnectionRow>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
