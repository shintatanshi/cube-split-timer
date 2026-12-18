import { useEffect, useState } from "react";
import type { AppPage } from "../app/appTypes";
import { BRAND_LOGO_CANDIDATE_SOURCES, DEFAULT_BRAND_LOGO_SOURCE, FIGMA_UI_TRIAL_ENABLED } from "../app/constants";
import { APP_NAV_ITEMS, FIGMA_TRIAL_DESKTOP_NAV_ITEMS, formatBadgeCount, getMobilePrimaryNavKey, getNavNotificationCount, isNavItemCurrent, MOBILE_MORE_NAV_ITEMS, MOBILE_PRIMARY_NAV_ITEMS } from "../app/navigation";
import { loadImageCandidate, pickRandomItem } from "../app/browserHelpers";

export interface GlobalAppNavProps {
  activePage: AppPage;
  isAdmin: boolean;
  isRecordingMode: boolean;
  onNavigate: (path: string) => void;
  onOpenLogin: () => void;
  authLabel: string;
  authAvatarSource: string;
  isAuthLoading: boolean;
  isSignedIn: boolean;
  friendNotificationCount: number;
  chatUnreadCount: number;
}

export function GlobalAppNav({
  activePage,
  isAdmin,
  isRecordingMode,
  onNavigate,
  onOpenLogin,
  authLabel,
  authAvatarSource,
  isAuthLoading,
  isSignedIn,
  friendNotificationCount,
  chatUnreadCount,
}: GlobalAppNavProps) {
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [brandLogoSource, setBrandLogoSource] = useState(DEFAULT_BRAND_LOGO_SOURCE);
  const baseDesktopItems = FIGMA_UI_TRIAL_ENABLED
    ? FIGMA_TRIAL_DESKTOP_NAV_ITEMS
    : APP_NAV_ITEMS;
  const visibleBaseDesktopItems = isRecordingMode
    ? baseDesktopItems.filter((item) => ["timer", "analyzer", "learn"].includes(item.key))
    : baseDesktopItems;
  const desktopItems = isAdmin && !isRecordingMode
    ? [...visibleBaseDesktopItems, { key: "admin" as const, label: "管理", path: "/admin" }]
    : visibleBaseDesktopItems;
  const visibleMobilePrimaryItems = isRecordingMode
    ? MOBILE_PRIMARY_NAV_ITEMS.filter((item) => item.key !== "more")
    : MOBILE_PRIMARY_NAV_ITEMS;
  const mobileMoreItems = isAdmin && !isRecordingMode
    ? [...MOBILE_MORE_NAV_ITEMS, { key: "admin" as const, label: "管理", path: "/admin" }]
    : MOBILE_MORE_NAV_ITEMS;
  const mobileActiveKey = getMobilePrimaryNavKey(activePage);
  const mobileHiddenNotificationCount = isRecordingMode ? 0 : friendNotificationCount + chatUnreadCount;
  const accountLabel = isAuthLoading ? "アカウント" : isSignedIn ? authLabel : "ログイン";

  useEffect(() => {
    setIsMobileMoreOpen(false);
  }, [activePage]);

  useEffect(() => {
    if (isRecordingMode) {
      setBrandLogoSource(DEFAULT_BRAND_LOGO_SOURCE);
      return;
    }

    let isMounted = true;

    Promise.all(BRAND_LOGO_CANDIDATE_SOURCES.map(loadImageCandidate)).then((sources) => {
      if (!isMounted) {
        return;
      }

      const availableSources = sources.filter((source): source is string => source !== null);

      setBrandLogoSource(
        availableSources.length > 0 ? pickRandomItem(availableSources) : DEFAULT_BRAND_LOGO_SOURCE,
      );
    });

    return () => {
      isMounted = false;
    };
  }, [isRecordingMode]);

  const handleNavigate = (path: string) => {
    setIsMobileMoreOpen(false);
    onNavigate(path);
  };

  const handleOpenAccount = () => {
    setIsMobileMoreOpen(false);
    onOpenLogin();
  };

  return (
    <>
      <nav className="global-app-nav" aria-label="メインメニュー">
        <button className="global-brand" type="button" onClick={() => handleNavigate("/")}>
          <img src={brandLogoSource} alt="" aria-hidden="true" />
          <span>Cube Split Timer</span>
          <small>計測・解析・学ぶ</small>
        </button>
        <div className="global-nav-links">
          {desktopItems.map((item) => {
            const isCurrent = isNavItemCurrent(activePage, item.key);
            const badgeCount = getNavNotificationCount(
              item.key,
              friendNotificationCount,
              chatUnreadCount,
            );

            return (
              <button
                type="button"
                key={item.key}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => handleNavigate(item.path)}
              >
                <span className="nav-link-label">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="nav-notification-badge" aria-label={`未読通知 ${badgeCount}件`}>
                    {formatBadgeCount(badgeCount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!isRecordingMode && (
          <button
            className={isSignedIn ? "global-account-button global-account-button-signed-in" : "global-account-button"}
            type="button"
            onClick={handleOpenAccount}
          >
            {isSignedIn && <img src={authAvatarSource} alt="" aria-hidden="true" />}
            {accountLabel}
          </button>
        )}
      </nav>

      <header className="mobile-app-topbar">
        <button className="mobile-brand" type="button" onClick={() => handleNavigate("/")}>
          <img src={brandLogoSource} alt="" aria-hidden="true" />
          <span>
            <strong>Cube Split</strong>
            <small>Timer</small>
          </span>
        </button>
        {!isRecordingMode && (
          <button
            className={isSignedIn ? "mobile-account-button mobile-account-button-signed-in" : "mobile-account-button"}
            type="button"
            onClick={handleOpenAccount}
          >
            {isSignedIn && <img src={authAvatarSource} alt="" aria-hidden="true" />}
            {accountLabel}
          </button>
        )}
      </header>

      <nav className="mobile-tab-nav" aria-label="モバイルメニュー">
        {visibleMobilePrimaryItems.map((item) => {
          const isCurrent = mobileActiveKey === item.key;
          const isMore = item.key === "more";

          return (
            <button
              type="button"
              key={item.key}
              aria-current={isCurrent ? "page" : undefined}
              aria-expanded={isMore ? isMobileMoreOpen : undefined}
              aria-haspopup={isMore ? "dialog" : undefined}
              onClick={() => {
                if (isMore) {
                  if (FIGMA_UI_TRIAL_ENABLED) {
                    handleNavigate("/settings");
                    return;
                  }

                  setIsMobileMoreOpen((currentValue) => !currentValue);
                  return;
                }

                handleNavigate(item.path ?? "/");
              }}
            >
              <span
                className={`mobile-tab-icon mobile-tab-icon-${item.icon}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
              {isMore && mobileHiddenNotificationCount > 0 && (
                <span className="mobile-tab-notification-badge" aria-label={`未読通知 ${mobileHiddenNotificationCount}件`}>
                  {formatBadgeCount(mobileHiddenNotificationCount)}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {isMobileMoreOpen && (
        <div className="mobile-more-layer">
          <button
            className="mobile-more-backdrop"
            type="button"
            aria-label="その他メニューを閉じる"
            onClick={() => setIsMobileMoreOpen(false)}
          />
          <section className="mobile-more-sheet" aria-label="その他メニュー">
            <div className="mobile-more-head">
              <div>
                <p className="eyebrow">メニュー</p>
                <h2>その他</h2>
              </div>
              <button
                className="mobile-more-close"
                type="button"
                onClick={() => setIsMobileMoreOpen(false)}
              >
                閉じる
              </button>
            </div>
            <div className="mobile-more-grid">
              {mobileMoreItems.map((item) => {
                const isCurrent = isNavItemCurrent(activePage, item.key);
                const badgeCount = getNavNotificationCount(
                  item.key,
                  friendNotificationCount,
                  chatUnreadCount,
                );

                return (
                  <button
                    type="button"
                    key={item.key}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => handleNavigate(item.path)}
                  >
                    <span className="nav-link-label">{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="nav-notification-badge" aria-label={`未読通知 ${badgeCount}件`}>
                        {formatBadgeCount(badgeCount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              className={isSignedIn ? "mobile-more-account mobile-more-account-signed-in" : "mobile-more-account"}
              type="button"
              onClick={handleOpenAccount}
            >
              {isSignedIn && <img src={authAvatarSource} alt="" aria-hidden="true" />}
              {accountLabel}
            </button>
          </section>
        </div>
      )}
    </>
  );
}
