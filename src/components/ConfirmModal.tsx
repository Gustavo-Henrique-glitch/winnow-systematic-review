import Modal from './Modal';
import { useI18n } from '../i18n';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** 'danger' renders the confirm button in the destructive red style. */
  variant?: 'default' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Generic two-button confirmation dialog for reversible actions such as
 * bulk mark actions (reversible with Ctrl+Z within the session).
 */
export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  variant = 'default',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { t } = useI18n();
  if (!isOpen) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'border border-exclude text-exclude hover:bg-exclude/5'
      : 'bg-accent text-white hover:bg-accent-strong';

  return (
    <Modal onClose={onCancel} labelledBy="confirm-title" widthClassName="max-w-[440px]">
      <h3 id="confirm-title" className="font-serif text-[22px] font-medium leading-snug">
        {title}
      </h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{message}</p>

      <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-line pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 cursor-pointer rounded-lg border border-line px-4 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`h-10 cursor-pointer rounded-lg px-4 text-[13px] font-medium transition-colors ${confirmClasses}`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
