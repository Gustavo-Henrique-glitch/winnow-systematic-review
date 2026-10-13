import { useCallback, useState } from 'react';
import { translatorService, buildGoogleTranslateUrl } from '../services/translator';
import { useArticleStore } from '../store/useArticleStore';
import type { Article } from '../types/article';

export type TranslationFieldStatus = 'idle' | 'loading' | 'ready' | 'error';

interface FieldState {
  status: TranslationFieldStatus;
  error: string | null;
}

const IDLE_FIELD_STATE: FieldState = { status: 'idle', error: null };

export interface DownloadProgress {
  current: number;
  total: number;
}

/**
 * Orchestrates Fase M4's offline translation for the article detail
 * panel: lazily initializes the shared translatorService (model
 * download happens once, on first actual use), translates a field at
 * most once per article (results persist in the Zustand
 * translationCache, keyed by articleId — see useArticleStore), and
 * surfaces enough state for the UI to show progress/errors/retry
 * without ever crashing the app over a translation failure.
 */
export function useArticleTranslation() {
  const translationCache = useArticleStore((s) => s.translationCache);
  const setTranslation = useArticleStore((s) => s.setTranslation);

  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [titleState, setTitleState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [abstractState, setAbstractState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [useFallback, setUseFallback] = useState(translatorService.shouldUseFallback());

  const ensureInitialized = useCallback(async (): Promise<boolean> => {
    if (translatorService.isReady()) return true;
    setDownloadProgress({ current: 0, total: 1 });
    try {
      await translatorService.init((current, total) => setDownloadProgress({ current, total }));
      return true;
    } catch {
      setUseFallback(translatorService.shouldUseFallback());
      return false;
    } finally {
      setDownloadProgress(null);
    }
  }, []);

  const translateField = useCallback(
    async (article: Article, field: 'title' | 'abstract') => {
      const sourceText = field === 'title' ? article.title : article.abstract;
      if (!sourceText) return;

      const setFieldState = field === 'title' ? setTitleState : setAbstractState;

      if (translationCache[article.id]?.[field]) {
        setFieldState({ status: 'ready', error: null });
        return;
      }

      setFieldState({ status: 'loading', error: null });

      const initialized = await ensureInitialized();
      if (!initialized) {
        setFieldState({
          status: 'error',
          error: 'Não foi possível carregar o tradutor offline.',
        });
        return;
      }

      try {
        const translated = await translatorService.translate(sourceText);
        setTranslation(article.id, field, translated);
        setFieldState({ status: 'ready', error: null });
      } catch {
        setUseFallback(translatorService.shouldUseFallback());
        setFieldState({ status: 'error', error: 'Falha ao traduzir este texto.' });
      }
    },
    [translationCache, setTranslation, ensureInitialized],
  );

  const getTranslatedText = useCallback(
    (articleId: string, field: 'title' | 'abstract'): string | undefined => translationCache[articleId]?.[field],
    [translationCache],
  );

  const openExternalFallback = useCallback((text: string) => {
    const url = buildGoogleTranslateUrl(text);
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  return {
    downloadProgress,
    titleState,
    abstractState,
    useFallback,
    translateField,
    getTranslatedText,
    openExternalFallback,
  };
}
