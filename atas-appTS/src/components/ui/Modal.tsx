import {
  useEffect,
  useRef,
  type MouseEventHandler,
  type ReactEventHandler,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/Button';

export interface ModalProps {
  title: string;
  content: ReactNode;
  display: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  confirmIsLoading?: boolean;
  confirmLabel?: string;
}

export function Modal({
  title,
  content,
  display,
  onConfirm,
  onCancel,
  confirmIsLoading = false,
  confirmLabel = 'Confirm',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (display && !dialog.open) {
      dialog.showModal();
    } else if (!display && dialog.open) {
      dialog.close();
    }
  }, [display]);

  const handleBackdropClick: MouseEventHandler<HTMLDialogElement> = (event) => {
    if (event.target === dialogRef.current && onCancel && !confirmIsLoading) {
      onCancel();
    }
  };

  const handleCancel: ReactEventHandler<HTMLDialogElement> = (event) => {
    if (confirmIsLoading) {
      event.preventDefault();
      return;
    }

    if (onCancel) {
      onCancel();
    } else {
      event.preventDefault();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      onCancel={handleCancel}
      className="m-auto w-[calc(100%-2rem)] max-w-md max-h-[80vh] overflow-y-auto
        bg-input border border-divider rounded-2xl p-6 shadow-2xl shadow-black/40
        text-primary
        backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={confirmIsLoading}
            aria-label="Close"
            className="text-accent-color hover:text-primary transition-colors cursor-pointer -mt-1 -mr-1 text-xl leading-none disabled:opacity-50"
          >
            &times;
          </button>
        )}
      </div>

      <div className="text-secondary text-sm mt-2">{content}</div>

      <div className="flex justify-end gap-2 mt-6">
        {onCancel && (
          <Button
            onClick={onCancel}
            disabled={confirmIsLoading}
            variant="secondary"
          >
            Cancel
          </Button>
        )}
        <Button onClick={onConfirm} isLoading={confirmIsLoading}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
