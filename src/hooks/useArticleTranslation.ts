import { useCallback, useEffect, useState } from 'react';
import {
  translatorService,
  buildGoogleTranslateUrl,
  canTranslateOffline,
  translateOnline,
} from '../services/translator';
import { useArticleStore, type ArticleTranslation } from '../store/useArticleStore';
import { detectLanguageCode } from '../parsers/languageDetector';
import type { Article } from '../types/article';

export type TranslationFieldStatus = 'idle' | 'loading' | 'ready' | 'error';

interface FieldState {
  status: TranslationFieldStatus;
}

const IDLE_FIELD_STATE: FieldState = { status: 'idle' };

export interface DownloadProgress {
  current: number;
  total: number;
}

export interface TranslationHandle {
  downloadProgress: DownloadProgress | null;
  titleState: FieldState;
  abstractState: FieldState;
  useFallback: boolean;
  translateField: (article: Article, field: 'title' | 'abstract') => Promise<void>;
  getTranslatedText: (articleId: string, field: 'title' | 'abstract') => string | undefined;
  openExternalFallback: (text: string, source?: string | null) => void;
}

/**
 * Translates the article title/abstract into the app language. Uses the
 * offline Bergamot engine when the source/target pair has a model and the
 * online translator otherwise. Translations persist in the Zustand store
 * for the current import.
 */
export function useArticleTranslation(targetLanguage: string): TranslationHandle {
  const translationCache = useArticleStore((s) => s.translationCache);
  const setTranslation = useArticleStore((s) => s.setTranslation);

  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [titleState, setTitleState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [abstractState, setAbstractState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [useFallback, setUseFallback] = useState(translatorService.shouldUseFallback());

  // A different language invalidates the previous error/progress UI state.
  useEffect(() => {
    setTitleState(IDLE_FIELD_STATE);
    setAbstractState(IDLE_FIELD_STATE);
  }, [targetLanguage]);

  const translateOffline = useCallback(async (text: string, from: string, to: string) => {
    if (!translatorService.isReady(from, to)) {
      setDownloadProgress({ current: 0, total: 1 });
      try {
        await translatorService.init(from, to, (current, total) =>
          setDownloadProgress({ current, total }),
        );
      } finally {
        setDownloadProgress(null);
      }
    }
    return translatorService.translate(text, from, to);
  }, []);

  const translateField = useCallback(
    async (article: Article, field: 'title' | 'abstract') => {
      const sourceText = field === 'title' ? article.title : article.abstract;
      if (!sourceText) return;

      const setFieldState = field === 'title' ? setTitleState : setAbstractState;

      if (translationCache[article.id]?.[field]) {
        setFieldState({ status: 'ready' });
        return;
      }

      setFieldState({ status: 'loading' });
      const sourceLanguage = detectLanguageCode(article);

      try {
        let translated: string;
        if (sourceLanguage && canTranslateOffline(sourceLanguage, targetLanguage)) {
          translated = await translateOffline(sourceText, sourceLanguage, targetLanguage);
        } else {
          translated = await translateOnline(sourceText, targetLanguage);
        }
        setTranslation(article.id, field, translated);
        setUseFallback(translatorService.shouldUseFallback());
        setFieldState({ status: 'ready' });
      } catch {
        setUseFallback(translatorService.shouldUseFallback());
        setFieldState({ status: 'error' });
      }
    },
    [translationCache, setTranslation, targetLanguage, translateOffline],
  );

  const getTranslatedText = useCallback(
    (articleId: string, field: 'title' | 'abstract'): string | undefined => {
      const cache: ArticleTranslation | undefined = translationCache[articleId];
      return cache?.[field];
    },
    [translationCache],
  );

  const openExternalFallback = useCallback(
    (text: string, source?: string | null) => {
      const url = buildGoogleTranslateUrl(text, source || 'auto', targetLanguage);
      if (window.electronAPI?.openExternal) {
        window.electronAPI.openExternal(url);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    },
    [targetLanguage],
  );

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
