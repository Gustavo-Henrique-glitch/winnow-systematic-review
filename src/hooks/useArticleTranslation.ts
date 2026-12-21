import { useCallback, useEffect, useState } from 'react';
import {
  translatorService,
  buildGoogleTranslateUrl,
  canTranslateOffline,
  offlineRoute,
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
    const route = offlineRoute(from, to);
    if (route.length === 0) {
      throw new Error('No offline translation route for this language pair.');
    }

    let result = text;
    for (const leg of route) {
      if (!translatorService.isReady(leg.from, leg.to)) {
        setDownloadProgress({ current: 0, total: 1 });
        try {
          await translatorService.init(leg.from, leg.to, (current, total) =>
            setDownloadProgress({ current, total }),
          );
        } finally {
          setDownloadProgress(null);
        }
      }
      result = await translatorService.translate(result, leg.from, leg.to);
    }
    return result;
  }, []);

  const translateText = useCallback(
    async (text: string, sourceLanguage: string | null) => {
      if (sourceLanguage && canTranslateOffline(sourceLanguage, targetLanguage)) {
        try {
          return await translateOffline(text, sourceLanguage, targetLanguage);
        } catch {
          // Offline model failed: try the online translator instead of
          // failing the whole field.
          return translateOnline(text, targetLanguage, sourceLanguage);
        }
      }
      return translateOnline(text, targetLanguage, sourceLanguage);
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
          // One request at a time avoids rate limits on the online endpoint;
          // a failed keyword keeps its original text instead of failing all.
          const translated: string[] = [];
          let failures = 0;
          for (const keyword of article.keywords) {
            const trimmed = keyword.trim();
            if (!trimmed) {
              translated.push(keyword);
              continue;
            }
            try {
              translated.push(await translateText(trimmed, sourceLanguage));
            } catch {
              failures += 1;
              translated.push(keyword);
            }
          }
          if (failures > 0 && failures === article.keywords.length) {
            throw new Error('Could not translate the keywords.');
          }
          setTranslation(article.id, 'keywords', translated);
        } else {
          const sourceText = field === 'title' ? article.title : article.abstract;
          const translated = (await translateText(sourceText, sourceLanguage)).trim();
          if (!translated) throw new Error('Empty translation');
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
      // Fields run one after another: the offline engine handles one request
      // at a time and the online endpoint rate-limits bursts. The title goes
      // first so it is ready as soon as possible.
      await translateField(article, 'title');
      await translateField(article, 'abstract');
      await translateField(article, 'keywords');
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
