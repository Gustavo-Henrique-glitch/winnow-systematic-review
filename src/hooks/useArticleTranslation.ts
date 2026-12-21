import { useCallback, useEffect, useState } from 'react';
import {
  translatorService,
  buildGoogleTranslateUrl,
  canTranslateOffline,
  translateOnline,
} from '../services/translator';
import { useArticleStore, type ArticleTranslation, type TranslationField } from '../store/useArticleStore';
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
  keywordsState: FieldState;
  useFallback: boolean;
  translateField: (article: Article, field: TranslationField) => Promise<void>;
  translateAll: (article: Article) => Promise<void>;
  getTranslatedText: (articleId: string, field: 'title' | 'abstract') => string | undefined;
  getTranslatedKeywords: (articleId: string) => string[] | undefined;
  openExternalFallback: (text: string, source?: string | null) => void;
}

/**
 * Translates the article title, abstract and keywords into the app language.
 * Uses the offline Bergamot engine when the source/target pair has a model
 * and the online translator otherwise. Translations persist in the Zustand
 * store for the current import.
 */
export function useArticleTranslation(targetLanguage: string): TranslationHandle {
  const translationCache = useArticleStore((s) => s.translationCache);
  const setTranslation = useArticleStore((s) => s.setTranslation);

  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [titleState, setTitleState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [abstractState, setAbstractState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [keywordsState, setKeywordsState] = useState<FieldState>(IDLE_FIELD_STATE);
  const [useFallback, setUseFallback] = useState(translatorService.shouldUseFallback());

  // A different language invalidates the previous error/progress UI state.
  useEffect(() => {
    setTitleState(IDLE_FIELD_STATE);
    setAbstractState(IDLE_FIELD_STATE);
    setKeywordsState(IDLE_FIELD_STATE);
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

  const translateText = useCallback(
    async (text: string, sourceLanguage: string | null) => {
      if (sourceLanguage && canTranslateOffline(sourceLanguage, targetLanguage)) {
        return translateOffline(text, sourceLanguage, targetLanguage);
      }
      return translateOnline(text, targetLanguage);
    },
    [targetLanguage, translateOffline],
  );

  const setFieldState = useCallback((field: TranslationField, state: FieldState) => {
    if (field === 'title') setTitleState(state);
    else if (field === 'abstract') setAbstractState(state);
    else setKeywordsState(state);
  }, []);

  const translateField = useCallback(
    async (article: Article, field: TranslationField) => {
      const hasSource =
        field === 'title'
          ? Boolean(article.title)
          : field === 'abstract'
            ? Boolean(article.abstract)
            : article.keywords.length > 0;
      if (!hasSource) return;

      if (translationCache[article.id]?.[field]) {
        setFieldState(field, { status: 'ready' });
        return;
      }

      setFieldState(field, { status: 'loading' });
      const sourceLanguage = detectLanguageCode(article);

      try {
        if (field === 'keywords') {
          const translated = await Promise.all(
            article.keywords.map((keyword) => translateText(keyword, sourceLanguage)),
          );
          setTranslation(article.id, 'keywords', translated);
        } else {
          const sourceText = field === 'title' ? article.title : article.abstract;
          const translated = await translateText(sourceText, sourceLanguage);
          setTranslation(article.id, field, translated);
        }
        setUseFallback(translatorService.shouldUseFallback());
        setFieldState(field, { status: 'ready' });
      } catch {
        setUseFallback(translatorService.shouldUseFallback());
        setFieldState(field, { status: 'error' });
      }
    },
    [translationCache, setTranslation, setFieldState, translateText],
  );

  const translateAll = useCallback(
    async (article: Article) => {
      await Promise.all([
        translateField(article, 'title'),
        translateField(article, 'abstract'),
        translateField(article, 'keywords'),
      ]);
    },
    [translateField],
  );

  const getTranslatedText = useCallback(
    (articleId: string, field: 'title' | 'abstract'): string | undefined => {
      const cache: ArticleTranslation | undefined = translationCache[articleId];
      return cache?.[field] as string | undefined;
    },
    [translationCache],
  );

  const getTranslatedKeywords = useCallback(
    (articleId: string): string[] | undefined => translationCache[articleId]?.keywords,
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
    keywordsState,
    useFallback,
    translateField,
    translateAll,
    getTranslatedText,
    getTranslatedKeywords,
    openExternalFallback,
  };
}
