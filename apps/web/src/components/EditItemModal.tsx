import { maxTextLength } from "@golist/shared/domain/types";
import { memo, useEffect, useRef } from "react";
import Modal from "./Modal";
import { useI18n } from "../i18n";

type EditItemModalProps = {
  isOpen: boolean;
  name: string;
  quantity: string;
  onNameChange: (value: string) => void;
  onQuantityChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
};

const EditItemModal = memo(function EditItemModal({
  isOpen,
  name,
  quantity,
  onNameChange,
  onQuantityChange,
  onCancel,
  onSave,
}: EditItemModalProps) {
  const { t } = useI18n();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const quantityInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    if (wasOpenRef.current) {
      return;
    }

    wasOpenRef.current = true;

    if (quantity.trim().length === 0) {
      quantityInputRef.current?.focus();
      return;
    }

    const nameInput = nameInputRef.current;
    if (!nameInput) {
      return;
    }

    const nameLength = nameInput.value.length;
    nameInput.focus();
    nameInput.setSelectionRange(nameLength, nameLength);
  }, [isOpen, quantity]);

  if (!isOpen) {return null;}

  return (
    <Modal
      title={t("modal.editItem")}
      onClose={onCancel}
      pinned={
        <>
          <div className="modal__field">
            <label htmlFor="item-name">{t("common.name")}</label>
            <input
              id="item-name"
              ref={nameInputRef}
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder={t("common.name")}
              maxLength={maxTextLength}
            />
          </div>
          <div className="modal__field">
            <label htmlFor="item-quantity">{t("common.quantity")}</label>
            <input
              id="item-quantity"
              ref={quantityInputRef}
              value={quantity}
              onChange={(event) => onQuantityChange(event.target.value)}
              placeholder={t("common.quantity")}
              maxLength={maxTextLength}
            />
          </div>
        </>
      }
      actions={
        <>
          <button type="button" className="text-button" onClick={onCancel}>
            {t("common.cancel")}
          </button>
          <button type="button" className="text-button" onClick={onSave}>
            {t("common.save")}
          </button>
        </>
      }
    />
  );
});

export default EditItemModal;
