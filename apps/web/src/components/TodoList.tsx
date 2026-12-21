import {
  Fragment,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type MouseEvent,
  type MutableRefObject,
  type ReactNode,
} from "react";
import type { Item } from "@golist/shared/domain/types";
import EmptyState from "./EmptyState";
import { formatDueDate } from "../domain/dueDate";
import { parseRecurrence } from "../domain/recurrence";
import { describeRecurrence } from "../domain/recurrenceLabel";
import { groupShowsDueDate, groupTodos } from "../domain/todoGroups";
import { useBerlinToday } from "../hooks/useBerlinToday";
import { useI18n } from "../i18n";

// Row view of a todo-type list (ported from DoList). Shares the press,
// long-press, exit-animation and pull-to-refresh plumbing with ItemGrid.
// Rows are grouped under due-date headings (domain/todoGroups.ts).

type TodoRowProps = {
  item: Item;
  /** Whether the meta line starts with the due date (only the overdue and later groups show it). */
  showDate: boolean;
  /** Berlin midnight of today; relative date labels are computed against it. */
  today: number;
  isExiting: boolean;
  onExitComplete: (itemId: string) => void;
  isPressing: boolean;
  onPointerDown: (itemId: string, name: string) => void;
  onPointerUp: (itemId: string) => void;
  onPointerCancel: () => void;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

const TodoRow = memo(function TodoRow({
  item,
  showDate,
  today,
  isExiting,
  onExitComplete,
  isPressing,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onClick,
}: TodoRowProps) {
  const { locale, t } = useI18n();
  const rowRef = useRef<HTMLButtonElement>(null);

  // The exit animation collapses the row from its real height (titles wrap, so
  // rows are not a fixed height). Measure it before the first frame, with the
  // animation switched off for the read (its keyframes clamp max-height); until
  // the variable is set, they fall back to a default start height.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (isExiting && row) {
      row.style.animationName = "none";
      const height = row.offsetHeight;
      row.style.animationName = "";
      row.style.setProperty("--todo-exit-height", `${height}px`);
    }
  }, [isExiting]);

  // Meta line: "date · person · ↻ repeat"; parts that are not set are left out.
  const metaParts: { key: string; node: ReactNode }[] = [];
  if (showDate && item.dueDate !== undefined) {
    metaParts.push({
      key: "due",
      node: <span className="todo-item__due-date">{formatDueDate(item.dueDate, locale, t, today)}</span>,
    });
  }
  if (item.assignedTo) {
    metaParts.push({ key: "assignee", node: <span className="todo-item__assigned-to">{item.assignedTo}</span> });
  }
  if (item.recurrence) {
    const rule = parseRecurrence(item.recurrence);
    const description = rule ? describeRecurrence(rule, t) : "";
    metaParts.push({
      key: "recurrence",
      node: (
        <span
          className="todo-item__recurrence"
          aria-label={description ? `${t("todo.recurring")}: ${description}` : t("todo.recurring")}
        >
          <span aria-hidden="true">{description ? `↻ ${description}` : "↻"}</span>
        </span>
      ),
    });
  }

  return (
    <button
      ref={rowRef}
      type="button"
      data-item-id={item.id}
      className={`todo-item${isPressing ? " todo-item--pressing" : ""}${isExiting ? " todo-item--exit" : ""}`}
      onPointerDown={() => onPointerDown(item.id, item.name)}
      onPointerUp={() => onPointerUp(item.id)}
      onPointerLeave={onPointerCancel}
      onPointerCancel={onPointerCancel}
      onAnimationEnd={() => {
        if (isExiting) {
          onExitComplete(item.id);
        }
      }}
      onClick={onClick}
    >
      <span className="todo-item__checkbox" aria-hidden="true" />
      <span className="todo-item__content">
        <span className="todo-item__title">{item.name}</span>
        {metaParts.length > 0 ? (
          <span className="todo-item__meta">
            {metaParts.map((part, index) => (
              <Fragment key={part.key}>
                {index > 0 ? (
                  <>
                    {" "}
                    <span aria-hidden="true">·</span>{" "}
                  </>
                ) : null}
                {part.node}
              </Fragment>
            ))}
          </span>
        ) : null}
      </span>
      {item.points !== undefined ? (
        <span className="todo-item__points">{t(item.points === 1 ? "todo.pointsShort.one" : "todo.pointsShort.many", { count: item.points })}</span>
      ) : null}
    </button>
  );
});

type TodoListProps = {
  items: Item[];
  /** False until the first load from IndexedDB finished (no "All done!" flash before that). */
  isLoaded: boolean;
  exitingItemIds: Set<string>;
  onExitComplete: (itemId: string) => void;
  longPressTriggeredRef: MutableRefObject<boolean>;
  suppressItemPressRef: MutableRefObject<boolean>;
  pressedItemId: string | null;
  onPointerDown: (itemId: string, name: string) => void;
  onPointerUp: (itemId: string) => void;
  onPointerCancel: () => void;
  /** Completes a todo activated without a pointer (Enter/Space, screen readers). */
  onActivate: (itemId: string) => void;
};

const TodoList = memo(function TodoList({
  items,
  isLoaded,
  exitingItemIds,
  onExitComplete,
  longPressTriggeredRef,
  suppressItemPressRef,
  pressedItemId,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onActivate,
}: TodoListProps) {
  const { t } = useI18n();

  // Stable identity for the memoized rows (see ItemGrid). Pointer presses
  // complete a todo via onPointerUp; a click without a pointer (`detail` 0:
  // keyboard activation or a screen reader) completes it here instead.
  const handleItemClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (longPressTriggeredRef.current || suppressItemPressRef.current) {
        event.preventDefault();
        return;
      }
      const itemId = event.currentTarget.dataset.itemId;
      if (event.detail === 0 && itemId) {
        onActivate(itemId);
      }
    },
    [longPressTriggeredRef, suppressItemPressRef, onActivate],
  );

  // Regrouped when the items change or the Berlin day rolls over.
  const today = useBerlinToday();
  const groups = useMemo(() => groupTodos(items, today), [items, today]);

  return (
    <main className="todo-list" aria-label={t("todo.listLabel")}>
      {isLoaded && items.length === 0 ? <EmptyState hint={t("todo.empty")} /> : null}
      {groups.map((group) => (
        <section
          key={group.id}
          className={`todo-group todo-group--${group.id}`}
          aria-labelledby={`todo-group-${group.id}`}
        >
          <h3 id={`todo-group-${group.id}`} className="todo-group__title">
            {t(`todo.group.${group.id}`)}
          </h3>
          <div className="todo-group__rows">
            {group.items.map((item) => (
              <TodoRow
                key={item.id}
                item={item}
                showDate={groupShowsDueDate(group.id)}
                today={today}
                isExiting={exitingItemIds.has(item.id)}
                onExitComplete={onExitComplete}
                isPressing={pressedItemId === item.id}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onClick={handleItemClick}
              />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
});

export default TodoList;
