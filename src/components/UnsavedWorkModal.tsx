import Modal from './Modal';
import { useI18n, type MessageKey } from '../i18n';

interface UnsavedWorkModalProps {
  isOpen: boolean;
  type: 'exit' | 'import' | 'newSession';
  markedCount: number;
  onExport: () => void;
  onProceedWithoutExport: () => void;
  onCancel: () => void;
}

const COPY: Record<
  UnsavedWorkModalProps['type'],
  { titleKey: MessageKey; bodyKey: MessageKey; proceedKey: MessageKey }
> = {
  exit: {
    titleKey: 'unsaved.exitTitle',
    bodyKey: 'unsaved.exitBody',
    proceedKey: 'unsaved.proceedExit',
  },
  import: {
    titleKey: 'unsaved.importTitle',
    bodyKey: 'unsaved.importBody',
    proceedKey: 'unsaved.proceedImport',
  },
  newSession: {
    titleKey: 'unsaved.newSessionTitle',
    bodyKey: 'unsaved.newSessionBody',
    proceedKey: 'unsaved.proceedNewSession',
  },
};

export default function UnsavedWorkModal({
  isOpen,
  type,
  markedCount,
  onExport,
  onProceedWithoutExport,
  onCancel,
}: UnsavedWorkModalProps) {
  const { t } = useI18n();
  if (!isOpen) return null;

  const copy = COPY[type];

  return (
    <Modal onClose={onCancel} labelledBy="unsaved-title" widthClassName="max-w-[460px]">
      <h3 id="unsaved-title" className="font-serif text-[22px] font-medium leading-snug">
        {t(copy.titleKey)}
      </h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
        {t(copy.bodyKey, { count: markedCount })}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-line pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 cursor-pointer rounded-lg border border-line px-4 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          onClick={onProceedWithoutExport}
          className="h-10 cursor-pointer rounded-lg border border-exclude px-4 text-[13px] font-medium text-exclude transition-colors hover:bg-exclude/5"
        >
          {t(copy.proceedKey)}
        </button>
        <button
          type="button"
          onClick={onExport}
          className="h-10 cursor-pointer rounded-lg bg-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-accent-strong"
        >
          {t('unsaved.exportFirst')}
        </button>
      </div>
    </Modal>
  );
}
