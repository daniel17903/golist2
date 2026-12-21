import { Fragment, memo, useCallback, useMemo, useRef, type MouseEvent, type MutableRefObject } from "react";
import type { Item } from "@golist/shared/domain/types";
import EmptyState from "./EmptyState";
import CategoryHeading from "./CategoryHeading";
import ItemCard from "./ItemCard";
import { groupItemsByCategory } from "../domain/categoryGroups";
import { useGridLayoutAnimation } from "../hooks/useGridLayoutAnimation";

type ItemGridProps = {
  items: Item[];
  /** False until the first load from IndexedDB finished (no "All done!" flash before that). */
  isLoaded: boolean;
  listId: string | undefined;
  exitingItemIds: Set<string>;
  onExitComplete: (itemId: string) => void;
  longPressTriggeredRef: MutableRefObject<boolean>;
  suppressItemPressRef: MutableRefObject<boolean>;
  pressedItemId: string | null;
  onPointerDown: (itemId: string, name: string, quantityOrUnit?: string) => void;
  onPointerUp: (itemId: string) => void;
  onPointerCancel: () => void;
};

const ItemGrid = memo(function ItemGrid({
  items,
  isLoaded,
  listId,
  exitingItemIds,
  onExitComplete,
  longPressTriggeredRef,
  suppressItemPressRef,
  pressedItemId,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
}: ItemGridProps) {
  const gridRef = useRef<HTMLElement | null>(null);
  useGridLayoutAnimation(gridRef, items, listId);

  // `items` arrive sorted by category (sortItemsForList); the headings are
  // grid items of the same grid as the cards, so the order is untouched and
  // the layout animation sees one grid across all categories. Headings carry
  // no `data-item-id`, which is what makes useGridLayoutAnimation skip them.
  const groups = useMemo(() => groupItemsByCategory(items), [items]);

  // Hoisted so ItemCard (a React.memo component) receives a stable onClick
  // identity — an inline arrow here would give every card a new prop on
  // every ItemGrid render, defeating memoization. Reads two stable ref
  // objects, so the callback itself never needs to change identity.
  const handleItemClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (longPressTriggeredRef.current || suppressItemPressRef.current) {
        event.preventDefault();
      }
    },
    [longPressTriggeredRef, suppressItemPressRef],
  );

  return (
    <main ref={gridRef} className="list-grid">
      {isLoaded && items.length === 0 ? <EmptyState /> : null}
      {groups.map((group) => (
        <Fragment key={group.categoryId}>
          <CategoryHeading categoryId={group.categoryId} />
          {group.items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              isExiting={exitingItemIds.has(item.id)}
              onExitComplete={onExitComplete}
              isPressing={pressedItemId === item.id}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerCancel}
              onPointerCancel={onPointerCancel}
              onClick={handleItemClick}
            />
          ))}
        </Fragment>
      ))}
    </main>
  );
});

export default ItemGrid;
