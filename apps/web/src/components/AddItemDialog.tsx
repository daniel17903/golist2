import { maxTextLength } from "@golist/shared/domain/types";
import { memo, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { createPortal } from "react-dom";
import { getItemIcon } from "../domain/categories";
import { parseItemInput } from "../domain/inputParser";
import { useI18n } from "../i18n";
import type { Locale } from "../i18n/config";

export type AddItemDialogHandle = {
  focusInput: () => void;
};

type AddItemDialogProps = {
  isOpen: boolean;
  itemName: string;
  suggestions: string[];
  duplicatePreview: {
    name: string;
    quantityOrUnit?: string;
  } | null;
  onItemNameChange: (value: string) => void;
  onClose: () => void;
  onAddItem: () => void;
  onAddSuggestion: (name: string, quantityOrUnit?: string) => void;
  ref?: Ref<AddItemDialogHandle>;
};

type DuplicatePreviewCardProps = {
  name: string;
  quantityOrUnit?: string;
  locale: Locale;
  duplicateWarningLabel: string;
  duplicateAriaLabel: string;
  onAddSuggestion: (name: string, quantityOrUnit?: string) => void;
};

const DuplicatePreviewCard = memo(({
  name,
  quantityOrUnit,
  locale,
  duplicateWarningLabel,
  duplicateAriaLabel,
  onAddSuggestion,
}: DuplicatePreviewCardProps) => (
  <button
    type="button"
    className="item-card item-card--dialog item-card--duplicate"
    aria-label={duplicateAriaLabel}
    onClick={() => {
      void onAddSuggestion(name, quantityOrUnit);
    }}
  >
    <span className="item-icon" aria-hidden="true">
      <img src={getItemIcon(name, locale)} alt="" />
    </span>
    <div className="item-text item-text--duplicate">
      <span className="item-warning">{duplicateWarningLabel}</span>
    </div>
  </button>
));

DuplicatePreviewCard.displayName = "DuplicatePreviewCard";


type SuggestionCardProps = {
  name: string;
  locale: Locale;
  onAddSuggestion: (name: string, quantityOrUnit?: string) => void;
};

const SuggestionCard = memo(({ name, locale, onAddSuggestion }: SuggestionCardProps) => {
  const parsed = parseItemInput(name, locale);
  const displayName = parsed.name || name;

  return (
    <button
      type="button"
      className="item-card item-card--dialog"
      onClick={() => {
        if (!parsed.name) {return;}
        void onAddSuggestion(parsed.name, parsed.quantityOrUnit);
      }}
    >
      <span className="item-icon" aria-hidden="true">
        <img src={getItemIcon(displayName, locale)} alt="" />
      </span>
      <div className="item-text">
        <span className="item-name">{displayName}</span>
        {parsed.quantityOrUnit && (
          <span className="item-quantity">{parsed.quantityOrUnit}</span>
        )}
      </div>
    </button>
  );
});

SuggestionCard.displayName = "SuggestionCard";

const AddItemDialog = memo(function AddItemDialog({
  isOpen,
  itemName,
  suggestions,
  duplicatePreview,
  onItemNameChange,
  onClose,
  onAddItem,
  onAddSuggestion,
  ref,
}: AddItemDialogProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { locale, t } = useI18n();
  const duplicateWarningLabel = t("addItem.duplicateWarning");
  const duplicateAriaLabel = useMemo(
    () => (duplicatePreview ? `${duplicatePreview.name}. ${duplicateWarningLabel}` : ""),
    [duplicatePreview, duplicateWarningLabel],
  );
  const trimmedItemName = itemName.trim();

  useImperativeHandle(
    ref,
    () => ({
      focusInput: () => {
        inputRef.current?.focus();
      },
    }),
    [],
  );

  if (!isOpen) {return null;}

  const dialog = (
    <div className="modal-backdrop add-dialog" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="modal"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <form
          className="add-panel"
          onSubmit={(event) => {
            event.preventDefault();
            void onAddItem();
          }}
        >
          <input
            ref={inputRef}
            value={itemName}
            onChange={(event) => onItemNameChange(event.target.value)}
            placeholder={t("addItem.placeholder")}
            aria-label={t("addItem.itemName")}
            maxLength={maxTextLength}
          />
        </form>
        <div className="modal__grid">
          {duplicatePreview ? (
            <DuplicatePreviewCard
              name={duplicatePreview.name}
              quantityOrUnit={duplicatePreview.quantityOrUnit}
              locale={locale}
              duplicateWarningLabel={duplicateWarningLabel}
              duplicateAriaLabel={duplicateAriaLabel}
              onAddSuggestion={onAddSuggestion}
            />
          ) : null}
          {suggestions.map((name) => (
            <SuggestionCard
              key={name === trimmedItemName ? "__typed-preview__" : name}
              name={name}
              locale={locale}
              onAddSuggestion={onAddSuggestion}
            />
          ))}
        </div>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
});

export default AddItemDialog;
