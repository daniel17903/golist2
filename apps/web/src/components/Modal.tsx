import { memo, type FormEvent, type MouseEvent, type ReactNode } from "react";

type ModalProps = {
  title?: string;
  onClose: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  // Stays fixed below the title while `children` and `actions` scroll (the focused input of a form).
  pinned?: ReactNode;
  // Extra class of the backdrop (dialog-specific styling and stacking).
  className?: string;
  bodyClassName?: string;
  actionsClassName?: string;
  // Gives the round close button of the sheet this accessible name. Without it the button is only a
  // pointer shortcut (aria-hidden, not focusable) because the dialog has its own close/cancel action.
  closeLabel?: string;
  // When provided the modal renders as a <form> so Enter submits.
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
};

const stopPropagation = (event: MouseEvent) => {
  event.stopPropagation();
};

// Bottom sheet scaffold of every dialog (Brise design, docs/design/brise/brise-reference.md section 4).
//
// Structure: title row (+ close circle) and the optional `pinned` block stay fixed, everything else sits in ONE
// scroll area (`.modal__scroll`) that takes the remaining height. The backdrop keeps the sheet inside the visible
// area above the mobile keyboard (`--keyboard-inset` / `--keyboard-offset-top`, written by useKeyboardInset).
const Modal = memo(function Modal({
  title,
  onClose,
  actions,
  children,
  pinned,
  className,
  bodyClassName,
  actionsClassName,
  closeLabel,
  onSubmit,
}: ModalProps) {
  const header = (
    <div className="modal__header">
      {title ? <h2>{title}</h2> : <span />}
      <button
        type="button"
        className="modal__close"
        onClick={onClose}
        {...(closeLabel ? { "aria-label": closeLabel } : { "aria-hidden": true, tabIndex: -1 })}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
  const pinnedBlock = pinned ? <div className="modal__pinned">{pinned}</div> : null;
  const scroll = (
    <div className="modal__scroll">
      <div className={bodyClassName ? `modal__body ${bodyClassName}` : "modal__body"}>{children}</div>
      {actions ? (
        <div className={actionsClassName ? `modal__actions ${actionsClassName}` : "modal__actions"}>{actions}</div>
      ) : null}
    </div>
  );

  return (
    <div className={className ? `modal-backdrop ${className}` : "modal-backdrop"} role="dialog" aria-modal="true" onClick={onClose}>
      {onSubmit ? (
        <form className="modal" onSubmit={onSubmit} onClick={stopPropagation}>
          {header}
          {pinnedBlock}
          {scroll}
        </form>
      ) : (
        <div className="modal" onClick={stopPropagation}>
          {header}
          {pinnedBlock}
          {scroll}
        </div>
      )}
    </div>
  );
});

export default Modal;
