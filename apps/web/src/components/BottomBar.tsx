import { memo, useState } from "react";
import { useI18n } from "../i18n";

type BottomBarProps = {
  /** False next to the permanent lists column: the menu button is left out, its space stays. */
  showListMenu: boolean;
  onOpenDrawer: () => void;
  onAddItem: () => void;
  onShareList: () => void;
  canShareList: boolean;
  backendConnection: "unknown" | "online" | "offline";
  isBackendBusy: boolean;
};

const BottomBar = memo(function BottomBar({ showListMenu, onOpenDrawer, onAddItem, onShareList, canShareList, backendConnection, isBackendBusy }: BottomBarProps) {
  const { t } = useI18n();
  const [showOfflineInfo, setShowOfflineInfo] = useState(false);
  const showOfflineBadge = backendConnection === "offline";
  const showShareButton = canShareList && backendConnection !== "offline";

  return (
    <footer className="bottom-bar">
      {showListMenu ? (
        <button
          className="bottom-icon"
          type="button"
          aria-label={t("bottom.openListMenu")}
          onClick={onOpenDrawer}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      ) : (
        <span className="bottom-icon bottom-icon--placeholder" aria-hidden="true" />
      )}
      <button className="fab" type="button" onClick={onAddItem} aria-label={t("bottom.addItem")}>
        {/* "Cart" symbol: curved arrow + cart (Brise reference), no plus. */}
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <g>
            <path d="M5 25l5-3.5 9 8 21-13-3-12" />
            <circle cx="27" cy="36" r="3.7" />
            <circle cx="39" cy="28.5" r="3.7" />
          </g>
          <path d="M5 16C7 5 19 5 25 16M25.8 9.5L25 16l-6.5-1" />
        </svg>
      </button>
      <div className="bottom-bar__actions-right">
        <span className="header-status bottom-bar__status" role="status" aria-live="polite">
          {isBackendBusy ? (
            <span
              className="connection-spinner"
              aria-label={t("header.backendSyncing")}
              title={t("header.backendSyncing")}
            />
          ) : null}
          {showOfflineBadge ? (
            <button
              className="connection-badge"
              type="button"
              aria-label={t("header.backendStatus", { status: backendConnection })}
              aria-expanded={showOfflineInfo}
              onClick={() => setShowOfflineInfo((current) => !current)}
              onBlur={() => setShowOfflineInfo(false)}
            >
              <span className="connection-icon connection-icon--offline" aria-hidden="true">
                <img src="/icons/backend_offline_status.svg" alt="" className="connection-icon__image" />
              </span>
              <span className={`connection-badge__tooltip ${showOfflineInfo ? "connection-badge__tooltip--visible" : ""}`}>
                {t("header.backendStatusOfflineInfo")}
              </span>
            </button>
          ) : null}
        </span>
        {showShareButton ? (
          <button className="bottom-icon" type="button" aria-label={t("bottom.shareList")} onClick={onShareList}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
            </svg>
          </button>
        ) : null}
      </div>
    </footer>
  );
});

export default BottomBar;
