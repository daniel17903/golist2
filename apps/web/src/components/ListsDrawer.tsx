import { memo, useEffect, useMemo, useRef, useState, type PointerEvent, type TransitionEvent } from "react";
import { resolveListType, type Item, type List, type ListType } from "@golist/shared/domain/types";
import { sortListsByLastUsed } from "../domain/listRecency";
import { formatRelativeElapsedTime } from "../domain/relativeTime";
import { useI18n } from "../i18n";
import { useStore } from "../state/useStore";

type ListsDrawerProps = {
  /**
   * Permanent lists column (desktop): plain layout next to the list, not a
   * popup. It has no backdrop, no swipe gestures and no close button, and
   * `isOpen`/`onOpen`/`onClose` are ignored.
   */
  permanent?: boolean;
  isOpen: boolean;
  lists: List[];
  activeListId: string | null | undefined;
  onClose: () => void;
  onOpen: () => void;
  onSelectList: (listId: string) => void;
  onDeleteList: (listId: string) => void;
  onCreateList: () => void;
  onJoinList: () => void;
  onOpenSettings: () => void;
  onOpenImprint: () => void;
  onOpenPrivacy: () => void;
};

type DragMode = "opening" | "closing";

type DragState = {
  pointerId: number;
  startX: number;
  mode: DragMode;
  drawerWidth: number;
  // Last offset written during the drag; null until the finger moves.
  offset: number | null;
};

const noItems: Item[] = [];

const EDGE_SWIPE_WIDTH = 28;

// Drawer row icon per list type (line icons of the Brise reference): a
// shopping cart for shopping lists, a checklist for todo lists.
const listTypeIconPaths: Record<ListType, string> = {
  shopping: "M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1",
  todo: "M2 6l2 2 4-5M11 6h10M2 16l2 2 4-5M11 16h10",
};

const getCurrentTimestamp = () => Date.now();

// How far the finger had moved (to the right) at the last position the drag followed.
const followedDeltaX = (dragState: DragState) => {
  if (dragState.offset === null) {return 0;}
  return dragState.mode === "opening" ? dragState.offset + dragState.drawerWidth : dragState.offset;
};

// The permanent column never closes, so its "Updated ..." labels are
// refreshed on a timer instead of when the drawer opens.
const LABEL_REFRESH_MS = 60_000;
const CONFIRM_DELETE_TIMEOUT_MS = 8_000;

const ListsDrawer = memo(function ListsDrawer({
  permanent = false,
  isOpen,
  lists,
  activeListId,
  onClose,
  onOpen,
  onSelectList,
  onDeleteList,
  onCreateList,
  onJoinList,
  onOpenSettings,
  onOpenImprint,
  onOpenPrivacy,
}: ListsDrawerProps) {
  const { t, locale } = useI18n();
  const drawerRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(null);

  // "Shown" spans from the moment the drawer starts appearing (open or being
  // dragged in) until its slide-out transition has finished. Only while shown
  // does the drawer follow item changes for its "last updated" labels, so a
  // closed drawer neither re-renders nor walks the item history on every edit.
  const [isShown, setIsShown] = useState(isOpen);
  if ((isOpen || isDragging) && !isShown) {
    setIsShown(true);
  }
  // Becoming the permanent column unmounts the overlay mid-flight: no
  // transitionend or drag end will reset these, so drop them here (otherwise
  // shrinking the window again would leave the closed drawer subscribed to items).
  if (permanent && (isShown || isDragging)) {
    setIsShown(false);
    setIsDragging(false);
  }
  // The permanent column is always visible, so it always follows the items.
  const items = useStore((s) => (isShown || permanent ? s.items : noItems));

  // Most recently used list first. The order is taken when the drawer starts
  // to open, so picking a list doesn't reshuffle the rows as it slides out.
  const liveLastUsedAt = useStore((s) => s.listLastUsedAt);
  const isAppearing = isOpen || isDragging;
  const [wasAppearing, setWasAppearing] = useState(isAppearing);
  const [shownLastUsedAt, setShownLastUsedAt] = useState(liveLastUsedAt);
  if (isAppearing !== wasAppearing) {
    setWasAppearing(isAppearing);
    if (isAppearing) {
      setShownLastUsedAt(liveLastUsedAt);
    } else {
      // A delete confirmation does not survive closing the drawer.
      setConfirmDeleteListId(null);
    }
  }
  // The permanent column never opens, so it takes its snapshot of the recency
  // when it appears and again whenever the set of lists changes (created,
  // joined, deleted). Picking a list only records the new recency: it must not
  // move the row under the pointer.
  const listIdsKey = useMemo(() => lists.map((list) => list.id).sort().join("|"), [lists]);
  const [columnSnapshot, setColumnSnapshot] = useState({ listIdsKey, permanent, lastUsedAt: liveLastUsedAt });
  if (columnSnapshot.listIdsKey !== listIdsKey || columnSnapshot.permanent !== permanent) {
    if (columnSnapshot.permanent !== permanent) {
      // An armed delete confirmation does not carry over between column and overlay.
      setConfirmDeleteListId(null);
    }
    setColumnSnapshot({ listIdsKey, permanent, lastUsedAt: liveLastUsedAt });
  }
  const orderLastUsedAt = permanent ? columnSnapshot.lastUsedAt : shownLastUsedAt;
  const sortedLists = useMemo(() => sortListsByLastUsed(lists, orderLastUsedAt), [lists, orderLastUsedAt]);

  // The delete confirmation of the always-visible column would otherwise stay
  // armed (and red) until the next tap; it falls back after a few seconds.
  useEffect(() => {
    if (!permanent || confirmDeleteListId === null) {return;}
    const timer = window.setTimeout(() => setConfirmDeleteListId(null), CONFIRM_DELETE_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [permanent, confirmDeleteListId]);

  // The hint sits below the list: bring it into view when it is armed, so the
  // confirmation never happens off screen (short viewports, long lists).
  const hintRef = useRef<HTMLParagraphElement | null>(null);
  useEffect(() => {
    if (confirmDeleteListId !== null) {
      hintRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [confirmDeleteListId]);

  const [, setLabelClock] = useState(0);
  useEffect(() => {
    if (!permanent) {return;}
    const timer = window.setInterval(() => setLabelClock((tick) => tick + 1), LABEL_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [permanent]);

  const lastUpdatedAtByList = useMemo(() => {
    const updatedAtByList = new Map<string, number>();
    for (const list of lists) {
      updatedAtByList.set(list.id, list.updatedAt);
    }
    for (const item of items) {
      const current = updatedAtByList.get(item.listId);
      if (current !== undefined && item.updatedAt > current) {
        updatedAtByList.set(item.listId, item.updatedAt);
      }
    }
    return updatedAtByList;
  }, [lists, items]);

  const handleTransitionEnd = (event: TransitionEvent<HTMLElement>) => {
    if (event.target === event.currentTarget && event.propertyName === "transform" && !isOpen && !isDragging) {
      setIsShown(false);
    }
  };

  const relativeTimeFormatter = useMemo(
    () =>
      new Intl.RelativeTimeFormat(locale, {
        numeric: "auto",
      }),
    [locale],
  );

  const formatLastUpdated = (timestamp: number) => {
    if (!timestamp) {
      return t("drawer.neverUpdated");
    }

    return formatRelativeElapsedTime(getCurrentTimestamp() - timestamp, relativeTimeFormatter);
  };

  const getDrawerWidth = () => {
    const measured = drawerRef.current?.offsetWidth;
    if (measured && measured > 0) {return measured;}
    return Math.min(380, Math.round(window.innerWidth * 0.85));
  };

  const canDelete = lists.length > 1;
  const nextDeleteLabel = useMemo(
    () => lists.find((list) => list.id === confirmDeleteListId)?.name ?? "",
    [lists, confirmDeleteListId],
  );

  // Drag frames are written straight to the DOM (like pull-to-refresh) so the
  // drawer follows the finger without re-rendering on every pointermove.
  const applyDragOffset = (offset: number, drawerWidth: number) => {
    if (drawerRef.current) {
      drawerRef.current.style.transform = `translateX(${offset}px)`;
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(1 + offset / drawerWidth);
    }
  };

  const clearDragStyles = () => {
    if (drawerRef.current) {
      drawerRef.current.style.transform = "";
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = "";
    }
  };

  const handleDragStart = (event: PointerEvent<HTMLElement>, mode: DragMode) => {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") {return;}
    dragStateRef.current = { pointerId: event.pointerId, startX: event.clientX, mode, drawerWidth: getDrawerWidth(), offset: null };
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: PointerEvent<HTMLElement>) => {
    const dragState = dragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {return;}

    const { drawerWidth } = dragState;
    const deltaX = event.clientX - dragState.startX;

    if (dragState.mode === "opening") {
      const clampedDelta = Math.min(drawerWidth, Math.max(0, deltaX));
      dragState.offset = -drawerWidth + clampedDelta;
    } else {
      dragState.offset = Math.max(-drawerWidth, Math.min(0, deltaX));
    }
    applyDragOffset(dragState.offset, drawerWidth);
  };

  const handleDragEnd = (event: PointerEvent<HTMLElement>) => {
    const dragState = dragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {return;}

    // A cancelled touch (the browser took over, e.g. to scroll the list area) reports
    // clientX 0, which would read as a huge swipe to the left and close the drawer:
    // judge it by the last position the drag followed instead.
    const deltaX = event.type === "pointercancel" ? followedDeltaX(dragState) : event.clientX - dragState.startX;
    const threshold = dragState.drawerWidth * 0.35;

    const endsOpen = dragState.mode === "opening" ? deltaX > threshold : -deltaX <= threshold;
    if (endsOpen && dragState.mode === "opening") {
      onOpen();
    } else if (!endsOpen && dragState.mode === "closing") {
      onClose();
    }

    // Ending closed while already sitting in the closed position (an edge
    // tap without movement, or a drag released fully closed) starts no
    // transform transition, so no transitionend would clear `isShown`.
    const offset = dragState.offset ?? (dragState.mode === "opening" ? -dragState.drawerWidth : 0);
    if (!endsOpen && offset <= -dragState.drawerWidth) {
      setIsShown(false);
    }

    // Dropping the inline styles in the same task as the class change lets
    // the CSS transitions carry on from wherever the finger let go.
    clearDragStyles();
    setIsDragging(false);
    dragStateRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const panel = (
    <>
      <div className="drawer__head">
        <h2 className="drawer__title">{t("drawer.myLists")}</h2>
        {permanent ? null : (
          <button type="button" className="drawer__close" aria-label={t("common.close")} onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
      <div className="drawer__section">
        <div className="drawer__list">
          {sortedLists.map((list) => {
            const isConfirmingDelete = confirmDeleteListId === list.id;
            const isActive = list.id === activeListId;
            const listType = resolveListType(list);

            return (
              <div key={list.id} className={`drawer__item ${isActive ? "drawer__item--active" : ""}`}>
                <button
                  type="button"
                  className={`drawer__item-button ${isActive ? "drawer__item-button--active" : ""}`}
                  onClick={() => {
                    setConfirmDeleteListId(null);
                    onSelectList(list.id);
                  }}
                >
                  <span className="drawer__item-icon" aria-hidden="true" data-list-type={listType}>
                    <svg viewBox="0 0 24 24">
                      <path d={listTypeIconPaths[listType]} />
                    </svg>
                  </span>
                  <span className="drawer__item-copy">
                    <span className="drawer__item-label">{list.name}</span>
                    <span className="visually-hidden">{t(`listType.${listType}`)}</span>
                    <span className="drawer__item-meta">
                      {t("drawer.openUpdated", {
                        updated: formatLastUpdated(lastUpdatedAtByList.get(list.id) ?? list.updatedAt),
                      })}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`drawer__delete ${isConfirmingDelete ? "drawer__delete--confirm" : ""}`}
                  aria-label={
                    isConfirmingDelete
                      ? t("drawer.confirmDelete", { name: list.name })
                      : t("drawer.delete", { name: list.name })
                  }
                  disabled={!canDelete}
                  onClick={() => {
                    if (isConfirmingDelete) {
                      onDeleteList(list.id);
                      setConfirmDeleteListId(null);
                      return;
                    }

                    setConfirmDeleteListId(list.id);
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
        {nextDeleteLabel ? (
          <p ref={hintRef} className="drawer__delete-hint" role="status">
            {t("drawer.tapAgainToDelete", { name: nextDeleteLabel })}
          </p>
        ) : null}
        <div className="drawer__actions">
          <button type="button" className="drawer__new drawer__new--primary" onClick={onCreateList}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {t("drawer.createList")}
          </button>
          <button type="button" className="drawer__new drawer__new--secondary" onClick={onJoinList}>
            {t("drawer.joinList")}
          </button>
        </div>
      </div>

      <button type="button" className="drawer__settings" onClick={onOpenSettings}>
        <span>{t("drawer.settings")}</span>
        <span className="drawer__settings-chevron" aria-hidden="true">›</span>
      </button>

      <div className="drawer__legal-actions" role="group" aria-label={t("drawer.legal")}>
        <button type="button" className="drawer__legal-button" onClick={onOpenImprint}>
          {t("drawer.imprint")}
        </button>
        <button type="button" className="drawer__legal-button" onClick={onOpenPrivacy}>
          {t("drawer.privacy")}
        </button>
      </div>
    </>
  );

  if (permanent) {
    return (
      <aside className="drawer drawer--permanent" aria-label={t("drawer.myLists")}>
        {panel}
      </aside>
    );
  }

  return (
    <>
      {!isOpen ? (
        <div
          className="drawer-edge-swipe-zone"
          aria-hidden="true"
          onPointerDown={(event) => {
            if (event.clientX > EDGE_SWIPE_WIDTH) {return;}
            handleDragStart(event, "opening");
          }}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        />
      ) : null}
      <div
        className={`drawer-overlay ${isOpen ? "drawer-overlay--open" : ""} ${
          isDragging ? "drawer-overlay--dragging" : ""
        }`}
      >
        <div
          ref={backdropRef}
          className="drawer-backdrop"
          role="button"
          tabIndex={-1}
          onClick={onClose}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose();
            }
          }}
        />
        <aside
          ref={drawerRef}
          className={`drawer ${isOpen ? "drawer--open" : ""} ${isDragging ? "drawer--dragging" : ""}`}
          aria-hidden={!isOpen}
          onPointerDown={(event) => handleDragStart(event, "closing")}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onTransitionEnd={handleTransitionEnd}
        >
          {panel}
        </aside>
      </div>
    </>
  );
});

export default ListsDrawer;
