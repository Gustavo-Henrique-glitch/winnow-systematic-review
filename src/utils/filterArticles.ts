import type { Article } from '../types/article';
import type { ArticleStatus, Filters } from '../store/useArticleStore';
import {
  type BooleanNode,
  normalizeSearchText,
  evaluateAst,
} from '../parsers/booleanParser';
import { detectStudyTypes } from '../parsers/studyTypeDetector';
import { extractParticipantCount } from '../parsers/participantsExtractor';
import { detectLanguageCode } from '../parsers/languageDetector';

function statusFilterKey(status: ArticleStatus): keyof Filters['statusFilter'] {
  switch (status) {
    case 'include':
      return 'include';
    case 'exclude':
      return 'exclude';
    case 'maybe':
      return 'maybe';
    case null:
      return 'unmarked';
  }
}

function fieldText(article: Article, field: Filters['requiredTermsField']): string {
  switch (field) {
    case 'title':
      return article.title;
    case 'abstract':
      return article.abstract;
    case 'keywords':
      return article.keywords.join(' ');
  }
}

function applySort(articles: Article[], sortBy: Filters['sortBy']): Article[] {
  if (sortBy === 'original') {
    return articles;
  }

  if (sortBy === 'title-asc' || sortBy === 'title-desc') {
    const sorted = [...articles].sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    );
    return sortBy === 'title-desc' ? sorted.reverse() : sorted;
  }

  // year-asc / year-desc: articles without a detected year stay at the end
  // regardless of direction, so "unknown" never ranks as "newest".
  const dated = articles.filter((a) => a.year !== null);
  const undated = articles.filter((a) => a.year === null);
  dated.sort((a, b) => (sortBy === 'year-asc' ? a.year! - b.year! : b.year! - a.year!));
  return [...dated, ...undated];
}

export function filterArticles(
  articles: Article[],
  filters: Filters,
  booleanAst: BooleanNode | null,
  marks: Record<string, ArticleStatus>,
): Article[] {
  const normalizedExcludeTerms = filters.excludeTerms
    .map((t) => normalizeSearchText(t.trim()))
    .filter(Boolean);

  const normalizedRequiredTerms = filters.requiredTerms
    .map((t) => normalizeSearchText(t.trim()))
    .filter(Boolean);

  const filtered = articles.filter((article) => {
    // Year range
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

    // Negative exclusion terms
    if (normalizedExcludeTerms.length > 0) {
      const normTitle = normalizeSearchText(article.title);
      const normAbs = normalizeSearchText(article.abstract);

      for (const term of normalizedExcludeTerms) {
        if (normTitle.includes(term) || normAbs.includes(term)) {
          return false;
        }
      }
    }

    // Boolean query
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

    // Study type (OR between selected categories)
    if (filters.studyTypes.length > 0) {
      const detected = detectStudyTypes(article);
      const matchesAny = filters.studyTypes.some((t) => detected.has(t));
      if (!matchesAny) return false;
    }

    // Participant count (articles with no detectable N always pass)
    if (filters.participantsMin !== null || filters.participantsMax !== null) {
      const n = extractParticipantCount(article.abstract);
      if (n !== null) {
        if (filters.participantsMin !== null && n < filters.participantsMin) return false;
        if (filters.participantsMax !== null && n > filters.participantsMax) return false;
      }
    }

    // Required terms (whitelist: OR between terms, single field)
    if (normalizedRequiredTerms.length > 0) {
      const normField = normalizeSearchText(fieldText(article, filters.requiredTermsField));
      const hasAny = normalizedRequiredTerms.some((term) => normField.includes(term));
      if (!hasAny) return false;
    }

    // Mark status
    const status = marks[article.id] ?? null;
    if (!filters.statusFilter[statusFilterKey(status)]) {
      return false;
    }

    // Article language (ISO 639-1 code, or "all")
    if (filters.language !== 'all') {
      if (detectLanguageCode(article) !== filters.language) return false;
    }

    return true;
  });

  // Sorting
  return applySort(filtered, filters.sortBy);
}
