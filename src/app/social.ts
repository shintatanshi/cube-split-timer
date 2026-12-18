import type { FriendConnection } from "../lib/friends";
import { formatDateTime } from "../lib/time";

export function getFriendProfilePublicIdFromPath(path: string): string {
  const rawPublicId = path.replace(/^\/friends\/?/, "").split("/")[0] ?? "";

  return normalizeFriendPublicId(decodeURIComponent(rawPublicId));
}

export function getChatPublicIdFromPath(path: string): string | null {
  const rawPublicId = path.replace(/^\/chat\/?/, "").split("/")[0] ?? "";
  const normalizedPublicId = normalizeFriendPublicId(decodeURIComponent(rawPublicId));

  return normalizedPublicId || null;
}

export function normalizeFriendPublicId(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}

export function getFriendConnectionDisplayName(connection: FriendConnection): string {
  return connection.displayName?.trim() || connection.publicId || "キューブ仲間";
}

export function getFriendConnectionMeta(connection: FriendConnection): string {
  if (connection.direction === "incoming") {
    return `申請日 ${formatDateTime(connection.createdAt)}`;
  }

  if (connection.direction === "outgoing") {
    return `送信日 ${formatDateTime(connection.createdAt)}`;
  }

  return `フレンド追加日 ${formatDateTime(connection.respondedAt ?? connection.createdAt)}`;
}
