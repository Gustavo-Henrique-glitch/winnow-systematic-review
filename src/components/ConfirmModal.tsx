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
 * Generic two-button confirmation dialog. Used by the Fase M2 bulk
 * mark actions ("Incluir visíveis", "Desmarcar TODOS", etc.) — unlike
 * UnsavedWorkModal, which always offers an export escape hatch, these
 * actions only need a plain "are you sure?" since they're reversible
 * with Ctrl+Z within the session.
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
  if (!isOpen) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'bg-white border border-[#DC2626] text-[#DC2626] hover:bg-red-50'
      : 'bg-[#171717] text-white hover:bg-neutral-800';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] select-none">
      <div className="w-[420px] bg-white rounded-[6px] shadow-lg border border-[#E5E5E5] p-6 flex flex-col gap-4">
        <h3 className="text-base font-semibold text-[#171717]">{title}</h3>
        <p className="text-sm text-[#525252] leading-relaxed">{message}</p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5E5E5]">
          <button
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-medium border border-[#E5E5E5] rounded-[6px] text-[#171717] hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${confirmClasses}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
