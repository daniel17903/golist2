import { useSyncExternalStore } from "react";

// From this viewport width on, the lists drawer is a permanent column next to
// the list (desktop layout, docs/design/brise/brise-reference.md §5). The same
// breakpoint is repeated in styles.css (`--lists-column-width`), keep both in sync.
export const LISTS_COLUMN_QUERY = "(min-width: 1024px)";

const subscribe = (onChange: () => void) => {
  if (typeof window.matchMedia !== "function") {
    return () => {};
  }
  const query = window.matchMedia(LISTS_COLUMN_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

const getSnapshot = () => typeof window.matchMedia === "function" && window.matchMedia(LISTS_COLUMN_QUERY).matches;

const getServerSnapshot = () => false;

// True while the viewport is wide enough for the permanent lists column. The
// column is plain layout, not a popup: it never goes through usePopupStack.
export const useListsColumn = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
