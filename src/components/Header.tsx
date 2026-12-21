import { useMemo, useState } from 'react';
import { Upload, Download, Eraser, Settings, FileText } from 'lucide-react';
import { useArticleStore, selectMarkedCount } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { useI18n } from '../i18n';
import { useToast } from '../context/ToastContext';
import { useImportFile } from '../hooks/useImportFile';
import Logo from './Logo';
import ExportModal from './ExportModal';
import UnsavedWorkModal from './UnsavedWorkModal';

interface HeaderProps {
  onOpenSettings: () => void;
}

export default function Header({ onOpenSettings }: HeaderProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const triggerImport = useImportFile();
  const articles = useArticleStore((s) => s.articles);
  const hasUnsavedMarks = useArticleStore((s) => s.hasUnsavedMarks);
  const setHasUnsavedMarks = useArticleStore((s) => s.setHasUnsavedMarks);
  const sourceFileName = useArticleStore((s) => s.sourceFileName);
  const clearAll = useArticleStore((s) => s.clearAll);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportConfirmOpen, setIsImportConfirmOpen] = useState(false);
  const [isNewSessionConfirmOpen, setIsNewSessionConfirmOpen] = useState(false);
  const [isNewSessionExportModalOpen, setIsNewSessionExportModalOpen] = useState(false);

  const { total, visible, noYear } = useMemo(() => {
    return {
      total: articles.length,
      visible: visibleArticles.length,
      noYear: articles.filter((article) => article.year === null).length,
    };
  }, [articles, visibleArticles]);

  const handleImportClick = () => {
    if (hasUnsavedMarks && markedCount > 0) {
      setIsImportConfirmOpen(true);
    } else {
      void triggerImport();
    }
  };

  const handleExportSuccess = (message: string) => {
    setHasUnsavedMarks(false);
    showToast(message);
  };

  const handleNewSessionClick = () => {
    if (articles.length === 0) return;
    setIsNewSessionConfirmOpen(true);
  };

  const handleNewSessionProceed = () => {
    setIsNewSessionConfirmOpen(false);
    clearAll();
    showToast(t('header.sessionStarted'));
  };

  const handleNewSessionExportSuccess = (message: string) => {
    setIsNewSessionExportModalOpen(false);
    clearAll();
    showToast(message);
  };

  return (
    <>
      <header className="flex h-[60px] shrink-0 select-none items-center justify-between gap-4 border-b border-line bg-surface px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Logo className="h-8 w-8 shrink-0" />
          <h1 className="font-serif text-[21px] font-semibold leading-none tracking-tight">
            {t('app.name')}
          </h1>
          {sourceFileName && (
            <span
              className="hidden min-w-0 items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1 text-[12px] text-muted md:inline-flex"
              title={sourceFileName}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[180px] truncate">{sourceFileName}</span>
            </span>
          )}
        </div>

        <div className="hidden items-center gap-4 text-[12.5px] text-muted lg:flex">
          <span className="text-ink-soft">{t('header.total', { count: total })}</span>
          <span className="text-line-strong">/</span>
          <span className="font-medium text-ink">{t('header.visible', { count: visible })}</span>
          {noYear > 0 && (
            <>
              <span className="text-line-strong">/</span>
              <span title={t('header.noYearTooltip')} className="cursor-help underline decoration-dotted underline-offset-4">
                {t('header.noYear', { count: noYear })}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleImportClick}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
          >
            <Upload className="h-4 w-4" />
            <span>{t('header.import')}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            disabled={markedCount === 0}
            title={markedCount === 0 ? t('header.nothingMarked') : t('header.exportTooltip')}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            <span>{t('header.export')}</span>
          </button>

          <button
            type="button"
            onClick={handleNewSessionClick}
            disabled={articles.length === 0}
            className="hidden h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40 xl:flex"
          >
            <Eraser className="h-4 w-4" />
            <span>{t('header.newSession')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t('header.settings')}
            title={t('header.settings')}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink-soft transition-colors hover:bg-paper hover:text-ink"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onSuccess={handleExportSuccess}
      />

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
          void triggerImport();
        }}
        onCancel={() => setIsImportConfirmOpen(false)}
      />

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

      <ExportModal
        isOpen={isNewSessionExportModalOpen}
        onClose={() => setIsNewSessionExportModalOpen(false)}
        onSuccess={handleNewSessionExportSuccess}
      />
    </>
  );
}
