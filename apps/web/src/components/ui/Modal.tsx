import {
  useEffect,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import "./Modal.css";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  descriptionId?: string;
  className?: string;
  children: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

export default function Modal({
  open,
  onClose,
  titleId,
  descriptionId,
  className,
  children,
  initialFocusRef,
  closeOnBackdrop = true,
  closeOnEscape = true,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const suppressCloseRef = useRef(false);
  const closeRequestedRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    suppressCloseRef.current = false;

    const handleNativeClose = () => {
      if (closeRequestedRef.current) {
        closeRequestedRef.current = false;
        return;
      }

      if (!suppressCloseRef.current) {
        onCloseRef.current();
      }
    };

    dialog?.addEventListener("close", handleNativeClose);

    if (open && dialog && !dialog.open) {
      dialog.showModal();

      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      }
    } else if (!open && dialog?.open) {
      suppressCloseRef.current = true;
      dialog.close();
    }

    return () => {
      dialog?.removeEventListener("close", handleNativeClose);
    };
  }, [open, initialFocusRef]);

  const closeFromUser = () => {
    const dialog = dialogRef.current;
    if (!dialog?.open) {
      onClose();
      return;
    }

    closeRequestedRef.current = true;
    dialog.close();
    onCloseRef.current();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (closeOnBackdrop && event.target === event.currentTarget) {
      closeFromUser();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={`ui-modal${className ? ` ${className}` : ""}`}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        if (!closeOnEscape) {
          event.preventDefault();
          return;
        }

        event.preventDefault();
        closeFromUser();
      }}
      onClick={handleBackdropClick}
    >
      {children}
    </dialog>
  );
}
