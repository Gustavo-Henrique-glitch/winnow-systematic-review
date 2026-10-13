import type { Article } from '../types/article';
import type { ArticleStatus, Filters } from '../store/useArticleStore';
import {
  type BooleanNode,
  normalizeSearchText,
  evaluateAst,
} from '../parsers/booleanParser';
import { detectStudyTypes } from '../parsers/studyTypeDetector';
import { extractParticipantCount } from '../parsers/participantsExtractor';
import { detectArticleLanguage } from '../parsers/languageDetector';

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

  // year-asc / year-desc — articles without a detected year are parked
  // at the end regardless of direction, rather than jumping to the top
  // when sorting descending (see AUDIT_REPORT.md-style reasoning: an
  // "unknown" shouldn't masquerade as "newest").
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

    // Fase M3a — tipo de estudo (OR entre categorias selecionadas)
    if (filters.studyTypes.length > 0) {
      const detected = detectStudyTypes(article);
      const matchesAny = filters.studyTypes.some((t) => detected.has(t));
      if (!matchesAny) return false;
    }

    // Fase M3b — N de participantes (artigo sem N detectável sempre passa)
    if (filters.participantsMin !== null || filters.participantsMax !== null) {
      const n = extractParticipantCount(article.abstract);
      if (n !== null) {
        if (filters.participantsMin !== null && n < filters.participantsMin) return false;
        if (filters.participantsMax !== null && n > filters.participantsMax) return false;
      }
    }

    // Fase M3c — termos obrigatórios (whitelist, OR entre tags, campo único)
    if (normalizedRequiredTerms.length > 0) {
      const normField = normalizeSearchText(fieldText(article, filters.requiredTermsField));
      const hasAny = normalizedRequiredTerms.some((term) => normField.includes(term));
      if (!hasAny) return false;
    }

    // Fase M3d — status de marcação
    const status = marks[article.id] ?? null;
    if (!filters.statusFilter[statusFilterKey(status)]) {
      return false;
    }

    // Fase M3e — idioma do abstract
    if (filters.language !== 'all') {
      if (detectArticleLanguage(article) !== filters.language) return false;
    }

    return true;
  });

  // Fase M3f — ordenação
  return applySort(filtered, filters.sortBy);
}
