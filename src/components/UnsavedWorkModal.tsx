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
  { title: string; body: (markedCount: number) => string; proceedLabel: string }
> = {
  exit: {
    title: 'Deseja exportar antes de sair?',
    body: (markedCount) =>
      `Você tem ${markedCount} artigos marcados que não foram exportados. Deseja exportar antes de sair?`,
    proceedLabel: 'Sair sem exportar',
  },
  import: {
    title: 'Aviso: Marcações existentes',
    body: () => 'Importar vai apagar as marcações atuais. Deseja exportar primeiro?',
    proceedLabel: 'Substituir sem exportar',
  },
  newSession: {
    title: 'Começar nova sessão?',
    body: (markedCount) =>
      `Isso vai apagar os ${markedCount} artigos marcados, os artigos importados e os filtros atuais — a sessão volta ao estado inicial. Deseja exportar antes?`,
    proceedLabel: 'Apagar sem exportar',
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
  if (!isOpen) return null;

  const copy = COPY[type];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] select-none">
      <div className="w-[440px] bg-white rounded-[6px] shadow-lg border border-[#E5E5E5] p-6 flex flex-col gap-4">
        <h3 className="text-base font-semibold text-[#171717]">{copy.title}</h3>

        <p className="text-sm text-[#525252] leading-relaxed">{copy.body(markedCount)}</p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5E5E5]">
          <button
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-medium border border-[#E5E5E5] rounded-[6px] text-[#171717] hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            Cancelar
          </button>

          <button
            onClick={onProceedWithoutExport}
            className="px-3.5 py-2 text-xs font-medium border border-[#DC2626] text-[#DC2626] hover:bg-red-50 rounded-[6px] transition-colors cursor-pointer"
          >
            {copy.proceedLabel}
          </button>

          <button
            onClick={onExport}
            className="px-4 py-2 text-xs font-medium rounded-[6px] bg-[#171717] text-white hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Exportar
          </button>
        </div>
      </div>
    </div>
  );
}
