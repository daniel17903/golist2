import { maxTextLength } from "@golist/shared/domain/types";
import { memo, useCallback, useImperativeHandle, useMemo, useRef, type FormEvent, type Ref } from "react";
import { createPortal } from "react-dom";
import { getItemIcon } from "../domain/categories";
import { parseItemInput } from "../domain/inputParser";
import { useI18n } from "../i18n";
import Modal from "./Modal";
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

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      void onAddItem();
    },
    [onAddItem],
  );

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
    <Modal
      className="add-dialog"
      title={t("bottom.addItem")}
      closeLabel={t("common.close")}
      onClose={onClose}
      onSubmit={handleSubmit}
      pinned={
        <input
          ref={inputRef}
          value={itemName}
          onChange={(event) => onItemNameChange(event.target.value)}
          placeholder={t("addItem.placeholder")}
          aria-label={t("addItem.itemName")}
          maxLength={maxTextLength}
        />
      }
      bodyClassName="modal__grid"
    >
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
    </Modal>
  );

  return createPortal(dialog, document.body);
});

export default AddItemDialog;
