import { memo } from "react";
import { useI18n } from "../i18n";

type EmptyStateProps = {
  /** Optional hint under the heading (todo lists show their "add a todo" hint). */
  hint?: string;
};

/** "All done!" state of an empty shopping or todo list. */
const EmptyState = memo(function EmptyState({ hint }: EmptyStateProps) {
  const { t } = useI18n();

  return (
    <div className="empty-state">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 13l5 5L20 6" />
      </svg>
      <h2 className="empty-state__title">{t("empty.allDone")}</h2>
      {hint ? <p className="empty-state__hint">{hint}</p> : null}
    </div>
  );
});

export default EmptyState;
