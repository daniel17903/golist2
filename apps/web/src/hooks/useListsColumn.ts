import { useSyncExternalStore } from "react";

// From this viewport width on, the lists drawer is a permanent column next to
// the list (desktop layout, docs/design/brise/brise-reference.md §5). The same
// breakpoint is repeated in styles.css (`--lists-column-width`), keep both in sync.
export const LISTS_COLUMN_QUERY = "(min-width: 1024px)";

// One MediaQueryList for the whole app: getSnapshot runs on every render of the
// root component, and `matches` stays live on the same object.
let query: MediaQueryList | null | undefined;
const getQuery = () => {
  if (query === undefined) {
    query = typeof window.matchMedia === "function" ? window.matchMedia(LISTS_COLUMN_QUERY) : null;
  }
  return query;
};

const subscribe = (onChange: () => void) => {
  const list = getQuery();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
};

const getSnapshot = () => getQuery()?.matches ?? false;

const getServerSnapshot = () => false;

// True while the viewport is wide enough for the permanent lists column. The
// column is plain layout, not a popup: it never goes through usePopupStack.
export const useListsColumn = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
