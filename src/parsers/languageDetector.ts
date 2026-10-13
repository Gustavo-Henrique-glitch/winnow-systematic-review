import { franc } from 'franc-min';
import type { Article } from '../types/article';

/** Simplified language bucket shown in the UI (dropdown: Todos/Inglês/Português/Outro). */
export type DetectedLanguage = 'en' | 'pt' | 'other';

function mapFrancCode(code: string): DetectedLanguage {
  if (code === 'eng') return 'en';
  if (code === 'por') return 'pt';
  // Includes 'und' (undetermined — text too short/ambiguous for franc
  // to classify) as well as every other detected language.
  return 'other';
}

/**
 * franc's trigram analysis is meaningfully more expensive per call than
 * the other heuristic filters (keyword/regex matching), and Article
 * objects stay referentially stable for the lifetime of an imported
 * session (setArticles only ever replaces the whole array on a new
 * import), so this caches the result per article instead of
 * re-running franc on every filter/render pass.
 */
const languageCache = new WeakMap<Article, DetectedLanguage>();

/** Detects the language bucket of an article's title+abstract text. */
export function detectArticleLanguage(article: Article): DetectedLanguage {
  const cached = languageCache.get(article);
  if (cached) return cached;

  const text = `${article.title} ${article.abstract}`.trim();
  const code = text.length > 0 ? franc(text) : 'und';
  const result = mapFrancCode(code);

  languageCache.set(article, result);
  return result;
}
