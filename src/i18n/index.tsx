import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en from './locales/en.json';
import {
  LANGUAGES,
  detectSystemLanguage,
  getLanguage,
  languageName,
  type LanguageCode,
} from './languages';

export type MessageKey = keyof typeof en;

type Messages = Record<string, string>;

const localeModules = import.meta.glob('./locales/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, Messages>;

const MESSAGES: Record<string, Messages> = {};
for (const [path, messages] of Object.entries(localeModules)) {
  const code = path.replace('./locales/', '').replace('.json', '');
  MESSAGES[code] = messages;
}

export const LANGUAGE_STORAGE_KEY = 'winnow.language';
const SOURCE_MESSAGES: Messages = en;

export function loadStoredLanguage(): LanguageCode | null {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored && getLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeLanguage(code: LanguageCode): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, code);
  } catch {
    // Storage can be unavailable (private mode, quota); the session still works.
  }
}

/** Stored preference if present, otherwise the operating system language. */
export function resolveInitialLanguage(): LanguageCode {
  return loadStoredLanguage() ?? detectSystemLanguage();
}

/** Translates a key with a lookup table, falling back to English. */
export function translate(
  language: LanguageCode,
  key: MessageKey,
  params?: Record<string, string | number | undefined | null>,
): string {
  const table = MESSAGES[language];
  let template = table?.[key] ?? SOURCE_MESSAGES[key] ?? key;
  if (params) {
    template = template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = params[name];
      return value === undefined || value === null ? match : String(value);
    });
  }
  return template;
}

interface I18nContextValue {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  t: (key: MessageKey, params?: Record<string, string | number | undefined | null>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => resolveInitialLanguage());

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' || language === 'ur' || language === 'fa' || language === 'he' ? 'rtl' : 'ltr';
  }, [language]);

  const setLanguage = useCallback((code: LanguageCode) => {
    if (!getLanguage(code)) return;
    setLanguageState(code);
    storeLanguage(code);
  }, []);

  const t = useCallback<I18nContextValue['t']>(
    (key, params) => translate(language, key, params),
    [language],
  );

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used inside an I18nProvider');
  }
  return context;
}

export { LANGUAGES, detectSystemLanguage, getLanguage, languageName };
export type { LanguageCode };
