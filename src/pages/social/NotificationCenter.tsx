import { useCallback, useEffect, useState } from "react";
import type { AuthUser } from "../../lib/auth";
import {
  getFriendConnections,
  markFriendRequestNotificationsSeen,
  respondFriendRequest,
  type FriendConnection,
} from "../../lib/friends";
import { CHAT_ICON_SOURCE } from "../../app/constants";
import { getAuthErrorMessage } from "../../app/authErrors";
import { getFriendConnectionDisplayName } from "../../app/social";
import { FriendConnectionRow } from "./FriendConnectionRow";

export interface NotificationCenterProps {
  user: AuthUser | null;
  isConfigured: boolean;
  onClose: () => void;
  onOpenLogin: () => void;
  onOpenFriends: () => void;
  onOpenFriendProfile: (publicId: string) => void;
  onOpenChat: () => void;
  chatUnreadCount: number;
  onNotificationsSeen: () => void;
  onFriendActivity: () => void;
}

export function NotificationCenter({
  user,
  isConfigured,
  onClose,
  onOpenLogin,
  onOpenFriends,
  onOpenFriendProfile,
  onOpenChat,
  chatUnreadCount,
  onNotificationsSeen,
  onFriendActivity,
}: NotificationCenterProps) {
  const [incomingRequests, setIncomingRequests] = useState<FriendConnection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [busyConnectionId, setBusyConnectionId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const loadNotifications = useCallback(async () => {
    if (!isConfigured || !user) {
      setIncomingRequests([]);
      return;
    }

    setIsLoading(true);
    setMessage("");

    try {
      const connections = await getFriendConnections();
      const nextIncomingRequests = connections.filter(
        (connection) => connection.direction === "incoming" && connection.status === "pending",
      );

      setIncomingRequests(nextIncomingRequests);
      await markFriendRequestNotificationsSeen();
      onNotificationsSeen();
    } catch (error) {
      setMessage(getAuthErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [isConfigured, onNotificationsSeen, user]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleRespond = async (connection: FriendConnection, accept: boolean) => {
    setBusyConnectionId(connection.requestId);
    setMessage("");

    try {
      await respondFriendRequest(connection.requestId, accept);
      setIncomingRequests((currentRequests) =>
        currentRequests.filter((currentRequest) => currentRequest.requestId !== connection.requestId),
      );
      setMessage(
        accept
          ? `${getFriendConnectionDisplayName(connection)} とフレンドになりました。`
          : `${getFriendConnectionDisplayName(connection)} の申請を拒否しました。`,
      );
      onFriendActivity();
    } catch (error) {
      setMessage(getAuthErrorMessage(error));
    } finally {
      setBusyConnectionId(null);
    }
  };

  return (
    <section className="notification-center" aria-label="通知センター">
      <div className="notification-center-head">
        <div>
          <p className="eyebrow">お知らせ</p>
          <h2>通知センター</h2>
        </div>
        <button className="ghost-button" type="button" onClick={onClose}>
          閉じる
        </button>
      </div>

      {!isConfigured ? (
        <p className="notification-empty">この機能は今は使えません。</p>
      ) : !user ? (
        <div className="notification-empty">
          <p>ログインするとフレンド申請の通知を見られます。</p>
          <button className="primary-button" type="button" onClick={onOpenLogin}>
            ログインへ
          </button>
        </div>
      ) : (
        <>
          {message && <div className="feedback-status" role="status">{message}</div>}
          {chatUnreadCount > 0 && (
            <button className="notification-chat-link" type="button" onClick={onOpenChat}>
              <img src={CHAT_ICON_SOURCE} alt="" aria-hidden="true" />
              <span>
                <strong>未読チャット {chatUnreadCount}件</strong>
                <small>チャット一覧で確認できます。</small>
              </span>
            </button>
          )}
          {isLoading ? (
            <p className="notification-empty">通知を読み込んでいます。</p>
          ) : incomingRequests.length === 0 ? (
            <p className="notification-empty">新しいフレンド申請はありません。</p>
          ) : (
            <div className="notification-list">
              {incomingRequests.map((connection) => (
                <FriendConnectionRow
                  connection={connection}
                  key={connection.requestId}
                  onOpenProfile={onOpenFriendProfile}
                >
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => void handleRespond(connection, true)}
                    disabled={busyConnectionId === connection.requestId}
                  >
                    承認
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => void handleRespond(connection, false)}
                    disabled={busyConnectionId === connection.requestId}
                  >
                    拒否
                  </button>
                </FriendConnectionRow>
              ))}
            </div>
          )}
          <button className="ghost-button" type="button" onClick={onOpenFriends}>
            フレンド画面へ
          </button>
        </>
      )}
    </section>
  );
}
