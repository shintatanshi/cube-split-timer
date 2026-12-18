import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AuthUser } from "../../lib/auth";
import {
  getChatMessages,
  getChatThreads,
  markChatMessagesRead,
  sendFriendMessage,
  type ChatMessage,
  type ChatThread,
} from "../../lib/chat";
import { getFriendPublicProfile, type FriendPublicProfile } from "../../lib/friends";
import { formatDateTime } from "../../lib/time";
import { getProfileAvatarOption } from "../../app/profile";
import { getAuthErrorMessage } from "../../app/authErrors";
import { normalizeFriendPublicId } from "../../app/social";

export interface ChatPageProps {
  user: AuthUser | null;
  isConfigured: boolean;
  publicId: string | null;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenFriends: () => void;
  onOpenChat: () => void;
  onOpenChatThread: (publicId: string) => void;
  onChatActivity: () => void;
}

export function getChatDisplayName(thread: ChatThread): string {
  return thread.displayName?.trim() || thread.publicId || "キューブ仲間";
}

export function getChatProfileDisplayName(profile: FriendPublicProfile): string {
  return profile.displayName?.trim() || profile.publicId || "キューブ仲間";
}

export function ChatPage({
  user,
  isConfigured,
  publicId,
  onBack,
  onOpenLogin,
  onOpenFriends,
  onOpenChat,
  onOpenChatThread,
  onChatActivity,
}: ChatPageProps) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [profile, setProfile] = useState<FriendPublicProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const normalizedPublicId = publicId ? normalizeFriendPublicId(publicId) : null;
  const isThreadView = Boolean(normalizedPublicId);

  const scrollMessagesToEnd = useCallback(() => {
    window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    });
  }, []);

  const loadThreads = useCallback(async (options: { silent?: boolean } = {}) => {
    if (!isConfigured || !user) {
      setThreads([]);
      return;
    }

    if (!options.silent) {
      setStatus("loading");
      setMessage("チャット一覧を読み込んでいます。");
    }

    try {
      const nextThreads = await getChatThreads();

      setThreads(nextThreads);
      if (!options.silent) {
        setStatus("idle");
        setMessage("");
      }
      onChatActivity();
    } catch (error) {
      setStatus("error");
      setMessage(getAuthErrorMessage(error));
    }
  }, [isConfigured, onChatActivity, user]);

  const loadThread = useCallback(async (options: { silent?: boolean } = {}) => {
    if (!isConfigured || !user || !normalizedPublicId) {
      setProfile(null);
      setMessages([]);
      return;
    }

    if (!options.silent) {
      setStatus("loading");
      setMessage("チャットを読み込んでいます。");
    }

    try {
      const [nextProfile, nextMessages] = await Promise.all([
        getFriendPublicProfile(normalizedPublicId),
        getChatMessages(normalizedPublicId),
      ]);

      setProfile(nextProfile);
      setMessages(nextMessages);
      await markChatMessagesRead(normalizedPublicId);
      if (!options.silent) {
        setStatus("idle");
        setMessage("");
      }
      onChatActivity();
      scrollMessagesToEnd();
    } catch (error) {
      setProfile(null);
      setMessages([]);
      setStatus("error");
      setMessage(getAuthErrorMessage(error));
    }
  }, [isConfigured, normalizedPublicId, onChatActivity, scrollMessagesToEnd, user]);

  useEffect(() => {
    if (isThreadView) {
      void loadThread();
      return;
    }

    void loadThreads();
  }, [isThreadView, loadThread, loadThreads]);

  useEffect(() => {
    if (!isThreadView || !user || !isConfigured) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void loadThread({ silent: true });
    }, 6000);

    return () => window.clearInterval(intervalId);
  }, [isConfigured, isThreadView, loadThread, user]);

  useEffect(() => {
    if (isThreadView || !user || !isConfigured) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void loadThreads({ silent: true });
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [isConfigured, isThreadView, loadThreads, user]);

  const handleSendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!normalizedPublicId) {
      return;
    }

    const trimmedDraft = draft.trim();

    if (!trimmedDraft) {
      setStatus("error");
      setMessage("メッセージを入力してください。");
      return;
    }

    if (trimmedDraft.length > 1000) {
      setStatus("error");
      setMessage("メッセージは1000文字以内にしてください。");
      return;
    }

    setIsSending(true);
    setStatus("idle");
    setMessage("");

    try {
      const sentMessage = await sendFriendMessage(normalizedPublicId, trimmedDraft);

      setMessages((currentMessages) => [...currentMessages, sentMessage]);
      setDraft("");
      setStatus("success");
      setMessage("送信しました。");
      onChatActivity();
      scrollMessagesToEnd();
    } catch (error) {
      setStatus("error");
      setMessage(getAuthErrorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const headerTitle = isThreadView ? "チャット" : "チャット一覧";

  return (
    <main className="app-shell chat-page">
      <header className="app-header friends-header">
        <div>
          <p className="eyebrow">チャット</p>
          <h1>{headerTitle}</h1>
        </div>
        <div className="header-actions">
          <button className="ghost-button" type="button" onClick={isThreadView ? onOpenChat : onBack}>
            {isThreadView ? "一覧へ" : "戻る"}
          </button>
          <button className="primary-button" type="button" onClick={onOpenFriends}>
            フレンドへ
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
          <p>承認済みのフレンドと1対1チャットできます。</p>
          <div className="feedback-actions">
            <button className="primary-button" type="button" onClick={onOpenLogin}>
              ログインへ
            </button>
          </div>
        </section>
      ) : isThreadView ? (
        <section className="chat-card">
          {profile && (
            <div className="chat-thread-head">
              <img src={getProfileAvatarOption(profile.avatarId).source} alt="" aria-hidden="true" />
              <div>
                <p className="eyebrow">フレンドチャット</p>
                <h2>{getChatProfileDisplayName(profile)}</h2>
                <p>{profile.publicId ? `@${profile.publicId}` : "ID未設定"}</p>
              </div>
            </div>
          )}

          {status !== "idle" && (
            <div
              className={`feedback-status${status === "loading" ? "" : ` feedback-status-${status}`}`}
              role="status"
            >
              {message}
            </div>
          )}

          <div className="chat-message-list" aria-label="メッセージ一覧">
            {messages.length === 0 ? (
              <p className="chat-empty">まだメッセージはありません。</p>
            ) : (
              messages.map((chatMessage) => {
                const isMine = chatMessage.senderId === user.id;

                return (
                  <article
                    className={isMine ? "chat-message chat-message-mine" : "chat-message"}
                    key={chatMessage.messageId}
                  >
                    <p>{chatMessage.body}</p>
                    <small>{formatDateTime(chatMessage.createdAt)}</small>
                  </article>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chat-compose" onSubmit={handleSendMessage}>
            <label>
              メッセージ
              <textarea
                rows={3}
                maxLength={1000}
                value={draft}
                placeholder="メッセージを書く"
                onChange={(event) => setDraft(event.currentTarget.value)}
              />
            </label>
            <button
              className="primary-button"
              type="submit"
              disabled={isSending || !draft.trim()}
            >
              {isSending ? "送信中..." : "送信"}
            </button>
          </form>
        </section>
      ) : (
        <section className="chat-card">
          {status !== "idle" && (
            <div
              className={`feedback-status${status === "loading" ? "" : ` feedback-status-${status}`}`}
              role="status"
            >
              {message}
            </div>
          )}

          {threads.length === 0 ? (
            <div className="chat-empty-panel">
              <p className="eyebrow">チャットなし</p>
              <h2>チャットできるフレンドがいません</h2>
              <p>フレンド申請が承認されると、ここにチャットが表示されます。</p>
            </div>
          ) : (
            <div className="chat-thread-list">
              {threads.map((thread) => (
                <button
                  className="chat-thread-row"
                  type="button"
                  key={thread.userId}
                  onClick={() => thread.publicId && onOpenChatThread(thread.publicId)}
                  disabled={!thread.publicId}
                >
                  <img src={getProfileAvatarOption(thread.avatarId).source} alt="" aria-hidden="true" />
                  <span>
                    <strong>{getChatDisplayName(thread)}</strong>
                    <em>{thread.publicId ? `@${thread.publicId}` : "ID未設定"}</em>
                    <small>{thread.lastMessage ?? "まだメッセージはありません。"}</small>
                  </span>
                  {thread.unreadCount > 0 && (
                    <mark>{thread.unreadCount > 99 ? "99+" : thread.unreadCount}</mark>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
