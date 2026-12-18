import { HELP_TOPICS } from "../helpContent";
import type { AppNavItem, AppPage, LocationInfo, MobilePrimaryNavItem, MobilePrimaryNavKey } from "./appTypes";
import { FIGMA_UI_TRIAL_ENABLED } from "./constants";

export const APP_NAV_ITEMS: AppNavItem[] = [
  { key: "timer", label: "計測", path: "/" },
  { key: "analyzer", label: "解析", path: "/analyzer" },
  { key: "learn", label: "学習", path: "/learn" },
  { key: "history", label: "履歴", path: "/history" },
  { key: "analysis", label: "分析", path: "/analysis" },
  { key: "practice", label: "練習", path: "/practice" },
  { key: "friends", label: "フレンド", path: "/friends" },
  { key: "chat", label: "チャット", path: "/chat" },
  { key: "help", label: "ヘルプ", path: "/help" },
  { key: "settings", label: "設定", path: "/settings" },
  { key: "feedback", label: "意見箱", path: "/feedback" },
];
export const FIGMA_TRIAL_DESKTOP_NAV_ITEMS: AppNavItem[] = [
  { key: "timer", label: "計測", path: "/" },
  { key: "analyzer", label: "解析", path: "/analyzer" },
  { key: "learn", label: "学ぶ", path: "/learn" },
  { key: "settings", label: "その他", path: "/settings" },
];

export const MOBILE_PRIMARY_NAV_ITEMS: MobilePrimaryNavItem[] = [
  { key: "timer", label: "計測", path: "/", icon: "timer" },
  { key: "analyzer", label: "解析", path: "/analyzer", icon: "analyzer" },
  { key: "learn", label: "学ぶ", path: "/learn", icon: "learn" },
  { key: "more", label: "その他", icon: "more" },
];

export const MOBILE_MORE_NAV_ITEMS: AppNavItem[] = [
  { key: "history", label: "履歴", path: "/history" },
  { key: "analysis", label: "分析", path: "/analysis" },
  { key: "practice", label: "練習", path: "/practice" },
  { key: "friends", label: "フレンド", path: "/friends" },
  { key: "chat", label: "チャット", path: "/chat" },
  { key: "help", label: "ヘルプ", path: "/help" },
  { key: "settings", label: "設定", path: "/settings" },
  { key: "feedback", label: "意見箱", path: "/feedback" },
];

export function getMobilePrimaryNavKey(activePage: AppPage): MobilePrimaryNavKey {
  if (activePage === "timer") {
    return "timer";
  }

  if (activePage === "analyzer" || activePage === "scramble") {
    return "analyzer";
  }

  if (activePage === "learn") {
    return "learn";
  }

  return "more";
}

export function isNavItemCurrent(activePage: AppPage, itemKey: AppPage): boolean {
  if (activePage === "friend-profile" && itemKey === "friends") {
    return true;
  }

  if (
    FIGMA_UI_TRIAL_ENABLED &&
    itemKey === "settings" &&
    !["timer", "analyzer", "scramble", "learn"].includes(activePage)
  ) {
    return true;
  }

  return activePage === itemKey;
}

export function getNavNotificationCount(
  itemKey: AppPage,
  friendNotificationCount: number,
  chatUnreadCount: number,
): number {
  if (FIGMA_UI_TRIAL_ENABLED && itemKey === "settings") {
    return friendNotificationCount + chatUnreadCount;
  }

  if (itemKey === "friends") {
    return friendNotificationCount;
  }

  if (itemKey === "chat") {
    return chatUnreadCount;
  }

  return 0;
}

export function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

export function getLocationInfo(): LocationInfo {
  const { pathname, search, hash } = window.location;
  let page: AppPage = "timer";

  if (pathname === "/history" || (pathname === "/" && hash === "#history")) {
    page = "history";
  } else if (pathname === "/analysis" || (pathname === "/" && hash === "#analysis")) {
    page = "analysis";
  } else if (pathname === "/practice" || (pathname === "/" && hash === "#practice")) {
    page = "practice";
  } else if (pathname === "/help") {
    page = "help";
  } else if (pathname.startsWith("/learn")) {
    page = "learn";
  } else if (pathname === "/analyzer" || pathname.startsWith("/analyzer/")) {
    page = "analyzer";
  } else if (pathname === "/scramble") {
    page = "scramble";
  } else if (pathname === "/feedback") {
    page = "feedback";
  } else if (pathname.startsWith("/friends/")) {
    page = "friend-profile";
  } else if (pathname === "/friends") {
    page = "friends";
  } else if (pathname === "/chat" || pathname.startsWith("/chat/")) {
    page = "chat";
  } else if (pathname === "/login") {
    page = "login";
  } else if (pathname === "/settings") {
    page = "settings";
  } else if (pathname === "/admin") {
    page = "admin";
  } else if (pathname === "/reset-password") {
    page = "reset-password";
  }

  return {
    page,
    path: pathname,
    search,
    hash,
  };
}

export function getHelpTopicId(hash: string): string {
  const topicId = hash.replace("#", "");

  return HELP_TOPICS.some((topic) => topic.id === topicId) ? topicId : "overview";
}
