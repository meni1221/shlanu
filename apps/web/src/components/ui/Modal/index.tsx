import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconX } from '@tabler/icons-react';
import { useScrollLock } from '../../../hooks/useScrollLock';
import { t } from '../../../lib/i18n';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Optional extra classes for the dialog panel (width overrides, etc.). */
  className?: string;
}

/**
 * Accessible, RTL-friendly dialog used by every "create / edit" form.
 *
 * Handles the parts that are easy to get wrong: Escape to close, click on the
 * backdrop to close, focus moved into the dialog on open and restored to the
 * previously focused element on close, and a locked page scroll.
 */
const Modal = ({ open, title, onClose, children, footer, className = '' }: ModalProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  // Callers pass inline onClose callbacks, so its identity changes on every
  // render. Keeping it in a ref stops the open effect below from re-running
  // (and stealing focus back to the dialog) on every keystroke inside it.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Freeze the page behind the dialog: dragging on the backdrop must not
  // scroll the content underneath.
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    // Focus the first field so keyboard users land inside the form; the close
    // button is only the fallback when the dialog has no field at all.
    const focusable =
      panelRef.current?.querySelector<HTMLElement>('input, select, textarea') ??
      panelRef.current?.querySelector<HTMLElement>(
        'button, [href], [tabindex]:not([tabindex="-1"])'
      );
    focusable?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  // card would center on the card instead of the screen.
  return createPortal(
    <div className="modal-backdrop fixed inset-0 z-50 flex h-[100dvh] items-center justify-center overscroll-contain bg-ink/40 p-4">
      {/* Backdrop: presentational, the dialog itself is the actionable element. */}
      <div className="absolute inset-0" aria-hidden="true" onClick={onClose} />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`relative flex max-h-full min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-12 border border-border bg-surface shadow-modal ${className}`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-4">
          <h2 id="modal-title" className="text-base font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-4 text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
            aria-label={t('סגירה')}
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>

        {footer && (
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-start">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
