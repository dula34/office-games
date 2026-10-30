import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { sk } from '../../i18n/sk';
import { Button } from './Button';
import styles from './ConfirmDialog.module.css';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** Red confirm button for actions that cannot be undone. */
  danger?: boolean;
}

interface ConfirmDialogProps extends ConfirmRequest {
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className={styles.backdrop} onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className={styles.dialog}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className={styles.title}>
          {title}
        </h2>
        <p id="confirm-message" className={styles.message}>
          {message}
        </p>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={onCancel}
            autoFocus // so an accidental Enter never confirms
          >
            {sk.confirm.cancel}
          </Button>
          <Button className={danger ? styles.danger : undefined} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Asks before running an action: `ask(request, action)`, and render `dialog` somewhere. */
export function useConfirm(): {
  ask: (request: ConfirmRequest, action: () => void) => void;
  dialog: ReactNode;
} {
  const [pending, setPending] = useState<{ request: ConfirmRequest; action: () => void } | null>(
    null,
  );
  const cancel = useCallback(() => setPending(null), []);
  const ask = useCallback(
    (request: ConfirmRequest, action: () => void) => setPending({ request, action }),
    [],
  );
  const dialog = pending && (
    <ConfirmDialog
      {...pending.request}
      onCancel={cancel}
      onConfirm={() => {
        setPending(null);
        pending.action();
      }}
    />
  );
  return { ask, dialog };
}
