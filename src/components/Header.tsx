import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, Download, Eraser } from 'lucide-react';
import { useArticleStore, selectMarkedCount } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import ExportModal from './ExportModal';
import UnsavedWorkModal from './UnsavedWorkModal';

export default function Header() {
  const { t } = useTranslation();
  const articles = useArticleStore((s) => s.articles);
  const marks = useArticleStore((s) => s.marks);
  const hasUnsavedMarks = useArticleStore((s) => s.hasUnsavedMarks);
  const setHasUnsavedMarks = useArticleStore((s) => s.setHasUnsavedMarks);
  const setArticles = useArticleStore((s) => s.setArticles);
  const sourceFileName = useArticleStore((s) => s.sourceFileName);
  const clearAll = useArticleStore((s) => s.clearAll);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [toast, setToast] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);
  const [isNewSessionConfirmOpen, setIsNewSessionConfirmOpen] = useState(false);
  const [isNewSessionExportModalOpen, setIsNewSessionExportModalOpen] = useState(false);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const executeImport = async () => {
    if (window.electronAPI?.openRisFile) {
      try {
        const res = await window.electronAPI.openRisFile();
        if (res && !res.canceled) {
          if (res.error) {
            showToast(t('header.toastImportErrorPrefix', { message: res.error }));
          } else if (res.articles && res.fileName) {
            setArticles(res.articles, res.fileName);
            if (res.articles.length === 0 && res.warning) {
              showToast(res.warning);
            } else {
              showToast(t('header.toastImportedCount', { count: res.articles.length }));
            }
          }
        }
      } catch {
        showToast(t('header.toastImportGenericError'));
      }
    } else {
      // Fallback para desenvolvimento web local
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.ris,.txt';
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const buffer = await file.arrayBuffer();
          const { decodeBuffer, parseRisString, getEmptyResultWarning } = await import(
            '../parsers/risParser'
          );
          const decoded = decodeBuffer(buffer);
          const parsed = parseRisString(decoded);
          setArticles(parsed, file.name);
          const warning = getEmptyResultWarning(decoded, parsed.length);
          if (warning) {
            showToast(warning);
          } else {
            showToast(t('header.toastImportedCount', { count: parsed.length }));
          }
        }
      };
      input.click();
    }
  };

  // Contadores em tempo real (Fase 7)
  const { total, included, excluded, maybe, unmarked, visible, noYear } = useMemo(() => {
    const totalCount = articles.length;
    let inc = 0;
    let exc = 0;
    let may = 0;
    let withoutYear = 0;

    for (const a of articles) {
      const status = marks[a.id];
      if (status === 'include') inc++;
      else if (status === 'exclude') exc++;
      else if (status === 'maybe') may++;

      if (a.year === null) withoutYear++;
    }

    const un = totalCount - (inc + exc + may);
    const vis = visibleArticles.length;

    return {
      total: totalCount,
      included: inc,
      excluded: exc,
      maybe: may,
      unmarked: un,
      visible: vis,
      noYear: withoutYear,
    };
  }, [articles, marks, visibleArticles]);

  // Verificação de trabalho não salvo antes de importar (Fase 9)
  const handleImportClick = () => {
    if (hasUnsavedMarks && markedCount > 0) {
      setIsImportConfirmOpen(true);
    } else {
      executeImport();
    }
  };

  const handleExportSuccess = (msg: string) => {
    setHasUnsavedMarks(false);
    showToast(msg);
  };

  // Fase M5 — "Nova sessão": sempre pede confirmação, pois clearAll()
  // descarta não só as marcações mas também os artigos importados e os
  // filtros ativos (volta a sessão ao estado inicial do app).
  const handleNewSessionClick = () => {
    if (articles.length === 0) return;
    setIsNewSessionConfirmOpen(true);
  };

  const handleNewSessionProceed = () => {
    setIsNewSessionConfirmOpen(false);
    clearAll();
    showToast(t('header.toastNewSessionStarted'));
  };

  const handleNewSessionExportSuccess = (msg: string) => {
    setIsNewSessionExportModalOpen(false);
    clearAll();
    showToast(msg);
  };

  return (
    <>
      <header className="h-[56px] px-4 flex items-center justify-between border-b border-[#E5E5E5] bg-[#FAFAFA] shrink-0 select-none">
        <div className="flex items-center gap-4">
          <h1 className="font-semibold text-[#171717] text-[14px] tracking-tight">
            {t('app.name')}
          </h1>
          {sourceFileName && (
            <span
              className="text-[12px] text-[#525252] font-mono truncate max-w-[180px] bg-white px-2 py-0.5 rounded-[4px] border border-[#E5E5E5]"
              title={sourceFileName}
            >
              {sourceFileName}
            </span>
          )}
        </div>

        {/* Contadores em tempo real (Fase 7) */}
        <div className="flex items-center text-[12px] text-[#525252] gap-1.5 font-normal">
          <span>{t('header.counters.total')}: <strong className="font-medium text-[#171717]">{total}</strong></span>
          <span className="text-[#A3A3A3]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            {t('header.counters.included')}: <strong className="font-medium text-[#171717]">{included}</strong>
          </span>
          <span className="text-[#A3A3A3]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            {t('header.counters.excluded')}: <strong className="font-medium text-[#171717]">{excluded}</strong>
          </span>
          <span className="text-[#A3A3A3]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#CA8A04]" />
            {t('header.counters.maybe')}: <strong className="font-medium text-[#171717]">{maybe}</strong>
          </span>
          <span className="text-[#A3A3A3]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D4D4D4]" />
            {t('header.counters.unmarked')}: <strong className="font-medium text-[#171717]">{unmarked}</strong>
          </span>
          <span className="text-[#A3A3A3]">·</span>
          <span>{t('header.counters.visible')}: <strong className="font-medium text-[#171717]">{visible}</strong></span>
          {noYear > 0 && (
            <>
              <span className="text-[#A3A3A3]">·</span>
              <span
                className="text-[#A3A3A3]"
                title="Artigos cujo ano de publicação não pôde ser identificado no .ris — eles não são afetados pelo filtro de Ano de Publicação"
              >
                {t('header.counters.noYearDetected', { count: noYear })}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {toast && (
            <div className="text-[12px] bg-[#171717] text-white px-3 py-1.5 rounded-[6px] shadow-sm">
              {toast}
            </div>
          )}

          <button
            onClick={handleImportClick}
            className="h-[36px] px-3.5 text-[13px] font-medium border border-[#E5E5E5] rounded-[6px] bg-transparent hover:bg-[#F5F5F5] text-[#171717] transition-colors duration-150 flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-inherit" />
            <span>{t('header.import')}</span>
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={markedCount === 0}
            className="h-[36px] px-3.5 text-[13px] font-medium rounded-[6px] bg-[#171717] text-white hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 flex items-center gap-2 cursor-pointer"
            title={markedCount === 0 ? t('header.exportDisabledTitle') : t('header.exportEnabledTitle')}
          >
            <Download className="w-4 h-4 text-inherit" />
            <span>{t('header.export')}</span>
          </button>

          <button
            onClick={handleNewSessionClick}
            disabled={articles.length === 0}
            aria-label="Começar nova sessão, apagando artigos importados, marcações e filtros"
            className="h-[36px] px-3.5 text-[13px] font-medium border border-[#E5E5E5] rounded-[6px] bg-transparent hover:bg-[#F5F5F5] text-[#171717] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 flex items-center gap-2 cursor-pointer"
            title={articles.length === 0 ? t('header.newSessionDisabledTitle') : t('header.newSessionEnabledTitle')}
          >
            <Eraser className="w-4 h-4 text-inherit" />
            <span>{t('header.newSession')}</span>
          </button>
        </div>
      </header>

      {/* Modal de Exportação */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onSuccess={handleExportSuccess}
      />

      {/* Modal de Proteção antes de Importar (Fase 9) */}
      <UnsavedWorkModal
        isOpen={isImportConfirmOpen}
        type="import"
        markedCount={markedCount}
        onExport={() => {
          setIsImportConfirmOpen(false);
          setIsExportModalOpen(true);
        }}
        onProceedWithoutExport={() => {
          setIsImportConfirmOpen(false);
          executeImport();
        }}
        onCancel={() => setIsImportConfirmOpen(false)}
      />

      {/* Modal de Confirmação de Nova Sessão (Fase M5) */}
      <UnsavedWorkModal
        isOpen={isNewSessionConfirmOpen}
        type="newSession"
        markedCount={markedCount}
        onExport={() => {
          setIsNewSessionConfirmOpen(false);
          setIsNewSessionExportModalOpen(true);
        }}
        onProceedWithoutExport={handleNewSessionProceed}
        onCancel={() => setIsNewSessionConfirmOpen(false)}
      />

      {/* Modal de Exportação engatilhado pelo fluxo de Nova Sessão */}
      <ExportModal
        isOpen={isNewSessionExportModalOpen}
        onClose={() => setIsNewSessionExportModalOpen(false)}
        onSuccess={handleNewSessionExportSuccess}
      />
    </>
  );
}
