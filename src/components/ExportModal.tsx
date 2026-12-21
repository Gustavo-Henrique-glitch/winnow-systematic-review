import { useState, useMemo, useEffect } from 'react';
import { X } from 'lucide-react';
import Modal from './Modal';
import { useArticleStore } from '../store/useArticleStore';
import { useI18n } from '../i18n';
import {
  EXPORT_FORMATS,
  type ExportFormat,
  type ExportScope,
  getArticlesForExport,
  generateExport,
} from '../utils/exportFormats';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export default function ExportModal({ isOpen, onClose, onSuccess }: ExportModalProps) {
  const { t } = useI18n();
  const articles = useArticleStore((s) => s.articles);
  const marks = useArticleStore((s) => s.marks);
  const sourceFileName = useArticleStore((s) => s.sourceFileName);

  const [format, setFormat] = useState<ExportFormat>('ris');
  const [scope, setScope] = useState<ExportScope>('includeOnly');
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [customFileName, setCustomFileName] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setIsExporting(false);
    }
  }, [isOpen]);

  const formatInfo = EXPORT_FORMATS.find((item) => item.id === format) ?? EXPORT_FORMATS[0];

  const defaultBaseName = useMemo(() => {
    if (!sourceFileName) return 'articles';
    return sourceFileName.replace(/\.[^/.]+$/, '');
  }, [sourceFileName]);

  const currentSuggestedFileName = useMemo(() => {
    const base = customFileName.trim() || `${defaultBaseName}_selected`;
    const extension = `.${formatInfo.extension}`;
    return base.toLowerCase().endsWith(extension) ? base : `${base}${extension}`;
  }, [customFileName, defaultBaseName, formatInfo.extension]);

  const exportItems = useMemo(() => {
    return getArticlesForExport(articles, marks, scope);
  }, [articles, marks, scope]);

  if (!isOpen) return null;

  const handleExport = async () => {
    if (exportItems.length === 0 || isExporting) return;

    setError(null);
    setIsExporting(true);
    const content = generateExport(format, exportItems);

    if (window.electronAPI?.saveFile) {
      try {
        const res = await window.electronAPI.saveFile({
          defaultName: currentSuggestedFileName,
          content,
          filters: [{ name: t(formatInfo.labelKey), extensions: [formatInfo.extension] }],
        });

        if (res && !res.canceled) {
          if (res.error) {
            setError(t('export.error', { detail: res.error }));
            setIsExporting(false);
            return;
          }
          if (res.filePath) {
            onSuccess(t('export.saved', { count: exportItems.length, path: res.filePath }));
            onClose();
          }
        }
      } catch {
        setError(t('export.errorGeneric'));
      } finally {
        setIsExporting(false);
      }
    } else {
      try {
        const blob = new Blob([content], { type: formatInfo.mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = currentSuggestedFileName;
        link.click();
        URL.revokeObjectURL(url);
        onSuccess(t('export.savedBrowser', { count: exportItems.length, name: currentSuggestedFileName }));
        onClose();
      } catch {
        setError(t('export.errorGeneric'));
      } finally {
        setIsExporting(false);
      }
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="export-title" widthClassName="max-w-[500px]">
      <div className="flex items-start justify-between gap-4">
        <h2 id="export-title" className="font-serif text-[26px] font-medium leading-tight">
          {t('export.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-paper hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-ink">{t('export.format')}</span>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {EXPORT_FORMATS.map((item, index) => (
            <label
              key={item.id}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] transition-colors ${
                format === item.id ? 'border-accent bg-accent-soft' : 'border-line hover:bg-paper'
              } ${index === EXPORT_FORMATS.length - 1 ? 'sm:col-span-2' : ''}`}
            >
              <input
                type="radio"
                name="export-format"
                value={item.id}
                checked={format === item.id}
                onChange={() => setFormat(item.id)}
                className="accent-accent"
              />
              <span>{t(item.labelKey)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-ink">{t('export.scope')}</span>
        <div className="flex flex-col gap-1.5">
          {(
            [
              ['includeOnly', 'export.scopeIncludeOnly'],
              ['includeAndMaybe', 'export.scopeIncludeAndMaybe'],
              ['allMarked', 'export.scopeAllMarked'],
            ] as [ExportScope, 'export.scopeIncludeOnly' | 'export.scopeIncludeAndMaybe' | 'export.scopeAllMarked'][]
          ).map(([value, labelKey]) => (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] transition-colors ${
                scope === value ? 'border-accent bg-accent-soft' : 'border-line hover:bg-paper'
              }`}
            >
              <input
                type="radio"
                name="export-scope"
                value={value}
                checked={scope === value}
                onChange={() => setScope(value)}
                className="accent-accent"
              />
              <span>{t(labelKey)}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-1.5">
        <label htmlFor="export-file-name" className="text-[13px] font-semibold text-ink">
          {t('export.fileName')}
        </label>
        <input
          id="export-file-name"
          type="text"
          placeholder={`${defaultBaseName}_selected`}
          value={customFileName}
          onChange={(event) => setCustomFileName(event.target.value)}
          className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-[13px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
        />
        <p className="text-[11.5px] text-muted">
          {t('export.savedAs', { name: currentSuggestedFileName })}
        </p>
      </div>

      <div className="mt-5 rounded-xl border border-line bg-paper px-3.5 py-3 text-[12.5px] text-ink-soft">
        {t('export.total', { count: exportItems.length })}
      </div>

      {error && <p className="mt-3 text-[12.5px] text-exclude">{error}</p>}

      <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-line pt-4">
        <button
          type="button"
          onClick={onClose}
          className="h-10 cursor-pointer rounded-lg border border-line px-4 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          onClick={handleExport}
          disabled={exportItems.length === 0 || isExporting}
          className="h-10 cursor-pointer rounded-lg bg-accent px-5 text-[13px] font-medium text-white transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isExporting ? t('export.exporting') : t('header.export')}
        </button>
      </div>
    </Modal>
  );
}
