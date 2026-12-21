import { describe, it, expect } from 'vitest';
import { LANGUAGES, LANGUAGE_CODES, detectSystemLanguage, normalizeLanguageTag } from './languages';
import { translate, LANGUAGE_STORAGE_KEY } from './index';
import en from './locales/en.json';

const localeModules = import.meta.glob('./locales/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, string>
>;

describe('language catalog', () => {
  it('contains exactly 50 unique languages', () => {
    expect(LANGUAGES).toHaveLength(50);
    expect(new Set(LANGUAGE_CODES).size).toBe(50);
    expect(LANGUAGE_CODES).toContain('en');
  });

  it('normalizes regional and legacy language tags', () => {
    expect(normalizeLanguageTag('pt-BR')).toBe('pt');
    expect(normalizeLanguageTag('zh-CN')).toBe('zh');
    expect(normalizeLanguageTag('nb-NO')).toBe('no');
    expect(normalizeLanguageTag('iw')).toBe('he');
    expect(normalizeLanguageTag('fil')).toBe('tl');
    expect(normalizeLanguageTag('xx-YY')).toBeNull();
  });

  it('detects a supported system language', () => {
    expect(LANGUAGE_CODES).toContain(detectSystemLanguage());
  });
});

describe('locale files', () => {
  const englishKeys = Object.keys(en);

  it('has one locale file per catalog language', () => {
    const files = Object.keys(localeModules).map((path) => path.replace('./locales/', '').replace('.json', ''));
    expect(new Set(files)).toEqual(new Set(LANGUAGE_CODES));
  });

  it('every locale has all English keys, no empty values and intact placeholders', () => {
    for (const code of LANGUAGE_CODES) {
      const messages = localeModules[`./locales/${code}.json`];
      expect(messages, `missing locale for ${code}`).toBeTruthy();
      expect(Object.keys(messages).sort(), `keys differ for ${code}`).toEqual([...englishKeys].sort());

      for (const key of englishKeys) {
        const value = messages[key];
        expect(value, `${code}: empty value for ${key}`).toBeTruthy();
        const placeholders = en[key as keyof typeof en].match(/\{\w+\}/g) ?? [];
        for (const token of placeholders) {
          expect(value, `${code}: ${key} lost placeholder ${token}`).toContain(token);
        }
      }
    }
  });

  it('translates messages and falls back to English for unknown languages', () => {
    expect(translate('pt', 'common.cancel')).not.toBe('');
    expect(translate('pt', 'header.total', { count: 7 })).toContain('7');
    expect(translate('xx', 'app.tagline')).toBe(en['app.tagline']);
    expect(translate('en', 'app.name')).toBe('Winnow');
  });

  it('uses a stable storage key', () => {
    expect(LANGUAGE_STORAGE_KEY).toBe('winnow.language');
  });
});
