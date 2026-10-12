import type { Article } from '../types/article';
import type { Filters } from '../store/useArticleStore';
import {
  type BooleanNode,
  normalizeSearchText,
  evaluateAst,
} from '../parsers/booleanParser';

export function filterArticles(
  articles: Article[],
  filters: Filters,
  booleanAst: BooleanNode | null,
): Article[] {
  const normalizedExcludeTerms = filters.excludeTerms
    .map((t) => normalizeSearchText(t.trim()))
    .filter(Boolean);

  return articles.filter((article) => {
    // 6a. Filtro por ano
    if (filters.yearFrom !== null) {
      if (article.year === null || article.year < filters.yearFrom) {
        return false;
      }
    }

    if (filters.yearTo !== null) {
      if (article.year === null || article.year > filters.yearTo) {
        return false;
      }
    }

    // 6b. Filtro de exclusão (termos negativos)
    if (normalizedExcludeTerms.length > 0) {
      const normTitle = normalizeSearchText(article.title);
      const normAbs = normalizeSearchText(article.abstract);

      for (const term of normalizedExcludeTerms) {
        if (normTitle.includes(term) || normAbs.includes(term)) {
          return false;
        }
      }
    }

    // 6c. Busca booleana
    if (booleanAst !== null) {
      let targetText = '';
      switch (filters.scope) {
        case 'title':
          targetText = article.title;
          break;
        case 'abstract':
          targetText = article.abstract;
          break;
        case 'keywords':
          targetText = article.keywords.join(' ');
          break;
        case 'all':
        default:
          targetText = `${article.title} ${article.abstract} ${article.keywords.join(' ')}`;
          break;
      }

      const normTarget = normalizeSearchText(targetText);
      if (!evaluateAst(booleanAst, normTarget)) {
        return false;
      }
    }

    return true;
  });
}
