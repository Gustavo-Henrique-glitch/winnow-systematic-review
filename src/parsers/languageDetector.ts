import { franc } from 'franc-min';
import type { Article } from '../types/article';
import { LANGUAGES } from '../i18n/languages';

const FRANC_TO_CODE = new Map<string, string>();
for (const language of LANGUAGES) {
  for (const francCode of language.franc) {
    FRANC_TO_CODE.set(francCode, language.code);
  }
}
const SUPPORTED_FRANC_CODES = [...FRANC_TO_CODE.keys()];

/**
 * franc's trigram analysis is more expensive than the other heuristic
 * filters, and Article objects stay referentially stable for the lifetime
 * of an imported session, so results are cached per article object.
 */
const languageCache = new WeakMap<object, string | null>();

/**
 * Detects the language of an article from its title, abstract and keywords
 * as an ISO 639-1 code from the supported catalog, or null when the text is
 * too short or ambiguous to classify. Restricting franc to the supported
 * languages reduces wrong guesses on short titles.
 */
export function detectLanguageCode(
  article: Pick<Article, 'title' | 'abstract'> & { keywords?: string[] },
): string | null {
  const cached = languageCache.get(article);
  if (cached !== undefined) return cached;

  const text = [article.title, article.abstract, (article.keywords ?? []).join(' ')]
    .filter(Boolean)
    .join(' ')
    .trim();
  const francCode =
    text.length > 0 ? franc(text, { only: SUPPORTED_FRANC_CODES }) : 'und';
  const result = FRANC_TO_CODE.get(francCode) ?? null;

  languageCache.set(article, result);
  return result;
}
