import { useCallback } from 'react';
import { useArticleStore } from '../store/useArticleStore';
import { useI18n } from '../i18n';
import { useToast } from '../context/ToastContext';

/**
 * Opens the native file picker (Electron) or a browser file input (web
 * fallback), parses any supported reference format and loads the articles
 * into the store. Reports counts and errors through the toast.
 */
export function useImportFile(): () => Promise<void> {
  const { t } = useI18n();
  const { showToast } = useToast();
  const setArticles = useArticleStore((s) => s.setArticles);

  return useCallback(async () => {
    if (window.electronAPI?.openImportFile) {
      try {
        const res = await window.electronAPI.openImportFile();
        if (!res || res.canceled) return;
        if (res.error) {
          showToast(t('header.importError', { detail: res.error }));
          return;
        }
        if (res.articles && res.fileName) {
          setArticles(res.articles, res.fileName);
          if (res.articles.length === 0 && res.warning === 'noRecords') {
            showToast(t('header.noRecords'));
          } else {
            showToast(t('header.articlesLoaded', { count: res.articles.length }));
          }
        }
      } catch {
        showToast(t('header.importErrorGeneric'));
      }
      return;
    }

    // Web development fallback (no Electron bridge).
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ris,.bib,.enw,.nbib,.medline,.csv,.txt';
    input.onchange = async (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const buffer = await file.arrayBuffer();
        const { decodeBuffer } = await import('../parsers/risParser');
        const { parseImportString } = await import('../parsers/importParser');
        const decoded = decodeBuffer(buffer);
        const parsed = parseImportString(decoded, file.name);
        setArticles(parsed, file.name);
        if (parsed.length === 0 && decoded.trim().length > 0) {
          showToast(t('header.noRecords'));
        } else {
          showToast(t('header.articlesLoaded', { count: parsed.length }));
        }
      } catch {
        showToast(t('header.importErrorGeneric'));
      }
    };
    input.click();
  }, [setArticles, showToast, t]);
}
