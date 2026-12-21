import { memo } from "react";
import { useI18n } from "../i18n";

type CategoryHeadingProps = {
  categoryId: string;
};

// Spans the whole row of the item grid (`.list-grid`); the cards of the
// category follow it as ordinary grid items, so the grid layout animation
// (useGridLayoutAnimation) keeps working across categories.
const CategoryHeading = memo(function CategoryHeading({ categoryId }: CategoryHeadingProps) {
  const { t } = useI18n();
  return (
    <h2 className="category-heading" data-category-id={categoryId}>
      {t(`category.${categoryId}`)}
    </h2>
  );
});

export default CategoryHeading;
