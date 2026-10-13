import { useState, useMemo } from 'react';
import { useArticleStore } from '../store/useArticleStore';
import {
  type ExportFormat,
  type ExportScope,
  getArticlesForExport,
  generateRisExport,
  generateCsvExport,
} from '../utils/exportFormats';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export default function ExportModal({ isOpen, onClose, onSuccess }: ExportModalProps) {
  const articles = useArticleStore((s) => s.articles);
  const marks = useArticleStore((s) => s.marks);
  const sourceFileName = useArticleStore((s) => s.sourceFileName);

  const [format, setFormat] = useState<ExportFormat>('ris');
  const [scope, setScope] = useState<ExportScope>('includeOnly');

  // Calcula nome sugerido com base no arquivo original
  const defaultBaseName = useMemo(() => {
    if (!sourceFileName) return 'artigos';
    return sourceFileName.replace(/\.[^/.]+$/, '');
  }, [sourceFileName]);

  const [customFileName, setCustomFileName] = useState('');

  const currentSuggestedFileName = useMemo(() => {
    const base = customFileName.trim() || `${defaultBaseName}_filtrado`;
    const ext = format === 'ris' ? '.ris' : '.csv';
    return base.endsWith(ext) ? base : `${base}${ext}`;
  }, [customFileName, defaultBaseName, format]);

  // Contagem de itens para exportar no escopo atual
  const exportItems = useMemo(() => {
    return getArticlesForExport(articles, marks, scope);
  }, [articles, marks, scope]);

  if (!isOpen) return null;

  const handleExport = async () => {
    if (exportItems.length === 0) {
      return;
    }

    const content =
      format === 'ris'
        ? generateRisExport(exportItems)
        : generateCsvExport(exportItems);

    const ext = format === 'ris' ? 'ris' : 'csv';
    const filterDesc = format === 'ris' ? 'Arquivo RIS (*.ris)' : 'Arquivo CSV (*.csv)';

    if (window.electronAPI?.saveFile) {
      try {
        const res = await window.electronAPI.saveFile({
          defaultName: currentSuggestedFileName,
          content,
          filters: [{ name: filterDesc, extensions: [ext] }],
        });

        if (res && !res.canceled && res.filePath) {
          onSuccess(`Exportado ${exportItems.length} artigos para ${res.filePath}`);
          onClose();
        }
      } catch {
        // Erro ao salvar
      }
    } else {
      // Fallback para ambiente web
      const blob = new Blob([content], {
        type: format === 'ris' ? 'text/plain;charset=utf-8' : 'text/csv;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = currentSuggestedFileName;
      a.click();
      URL.revokeObjectURL(url);
      onSuccess(`Exportado ${exportItems.length} artigos para ${currentSuggestedFileName}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px] select-none">
      <div className="w-[420px] bg-white rounded-[6px] shadow-lg border border-[#E5E5E5] p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
          <h3 className="text-base font-semibold text-[#171717]">
            Exportar Artigos
          </h3>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Formato */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171717]">
            Formato de Exportação
          </label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="radio"
                name="export-format"
                value="ris"
                checked={format === 'ris'}
                onChange={() => setFormat('ris')}
                className="accent-[#171717]"
              />
              <span>RIS (.ris)</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="radio"
                name="export-format"
                value="csv"
                checked={format === 'csv'}
                onChange={() => setFormat('csv')}
                className="accent-[#171717]"
              />
              <span>CSV (.csv com BOM)</span>
            </label>
          </div>
        </div>

        {/* Escopo */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171717]">
            Escopo da Exportação
          </label>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="radio"
                name="export-scope"
                value="includeOnly"
                checked={scope === 'includeOnly'}
                onChange={() => setScope('includeOnly')}
                className="accent-[#171717]"
              />
              <span>Apenas Incluídos</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="radio"
                name="export-scope"
                value="includeAndMaybe"
                checked={scope === 'includeAndMaybe'}
                onChange={() => setScope('includeAndMaybe')}
                className="accent-[#171717]"
              />
              <span>Incluídos + Talvez</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
              <input
                type="radio"
                name="export-scope"
                value="allMarked"
                checked={scope === 'allMarked'}
                onChange={() => setScope('allMarked')}
                className="accent-[#171717]"
              />
              <span>Todos os marcados (Incluídos, Talvez e Excluídos)</span>
            </label>
          </div>
        </div>

        {/* Nome do arquivo */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#171717]">
            Nome do Arquivo
          </label>
          <input
            type="text"
            placeholder={`${defaultBaseName}_filtrado`}
            value={customFileName}
            onChange={(e) => setCustomFileName(e.target.value)}
            className="w-full py-2 px-3 text-xs bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] focus:outline-none focus:border-[#171717]"
          />
          <p className="text-[11px] text-[#525252]">
            Será salvo como: <span className="font-mono">{currentSuggestedFileName}</span>
          </p>
        </div>

        {/* Resumo da exportação */}
        <div className="p-3 bg-[#FAFAFA] border border-[#E5E5E5] rounded-[6px] text-xs text-[#525252]">
          Total a exportar neste escopo:{' '}
          <strong className="text-[#171717]">{exportItems.length} artigos</strong>
        </div>

        {/* Botões */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium border border-[#E5E5E5] rounded-[6px] text-[#171717] hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleExport}
            disabled={exportItems.length === 0}
            className="px-4 py-2 text-xs font-medium rounded-[6px] bg-[#171717] text-white hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Exportar
          </button>
        </div>
      </div>
    </div>
  );
}
