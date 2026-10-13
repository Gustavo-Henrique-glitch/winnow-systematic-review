import Papa from 'papaparse';
import type { Article } from '../types/article';
import type { ArticleStatus } from '../store/useArticleStore';

export type ExportScope = 'includeOnly' | 'includeAndMaybe' | 'allMarked';
export type ExportFormat = 'ris' | 'csv';

/**
 * Filters articles based on export scope and current marks.
 */
export function getArticlesForExport(
  articles: Article[],
  marks: Record<string, ArticleStatus>,
  scope: ExportScope,
): { article: Article; status: NonNullable<ArticleStatus> }[] {
  const result: { article: Article; status: NonNullable<ArticleStatus> }[] = [];

  for (const article of articles) {
    const status = marks[article.id];
    if (!status) continue;

    if (scope === 'includeOnly' && status === 'include') {
      result.push({ article, status });
    } else if (scope === 'includeAndMaybe' && (status === 'include' || status === 'maybe')) {
      result.push({ article, status });
    } else if (scope === 'allMarked') {
      result.push({ article, status });
    }
  }

  return result;
}

/**
 * Generates RIS formatted string.
 * UTF-8 without BOM, CRLF line endings.
 * Fields: TY (JOUR), TI, AU (each line), PY, AB, JO, DO, KW (each line), ER - + blank line.
 */
export function generateRisExport(
  items: { article: Article; status: NonNullable<ArticleStatus> }[],
): string {
  const crlf = '\r\n';
  let ris = '';

  for (const { article } of items) {
    ris += `TY  - JOUR${crlf}`;
    if (article.title) {
      ris += `TI  - ${article.title}${crlf}`;
    }
    for (const author of article.authors) {
      if (author) {
        ris += `AU  - ${author}${crlf}`;
      }
    }
    if (article.year !== null) {
      ris += `PY  - ${article.year}${crlf}`;
    }
    if (article.abstract) {
      // Abstracts may contain internal "\n" paragraph breaks (see
      // risParser's paragraph preservation). Re-emit each paragraph as a
      // blank-line-separated RIS continuation so a re-import reconstructs
      // the same paragraphs, instead of writing a raw "\n" inside what
      // RIS readers expect to be a single physical line.
      const paragraphs = article.abstract.split('\n');
      ris += `AB  - ${paragraphs[0]}${crlf}`;
      for (let i = 1; i < paragraphs.length; i++) {
        ris += `${crlf}${paragraphs[i]}${crlf}`;
      }
    }
    if (article.journal) {
      ris += `JO  - ${article.journal}${crlf}`;
    }
    if (article.doi) {
      ris += `DO  - ${article.doi}${crlf}`;
    }
    for (const kw of article.keywords) {
      if (kw) {
        ris += `KW  - ${kw}${crlf}`;
      }
    }
    ris += `ER  - ${crlf}${crlf}`;
  }

  return ris;
}

/**
 * Generates CSV formatted string with UTF-8 BOM.
 * Uses papaparse for robust escaping.
 * Columns: id, status, title, authors, year, journal, doi, abstract, keywords.
 */
export function generateCsvExport(
  items: { article: Article; status: NonNullable<ArticleStatus> }[],
): string {
  const data = items.map(({ article, status }) => ({
    id: article.id,
    status: status,
    title: article.title,
    authors: article.authors.join('; '),
    year: article.year !== null ? article.year : '',
    journal: article.journal,
    doi: article.doi,
    abstract: article.abstract,
    keywords: article.keywords.join('; '),
  }));

  const csv = Papa.unparse(data, {
    quotes: true,
    header: true,
  });

  // UTF-8 BOM prefix (\uFEFF) for Microsoft Excel compatibility
  return '\uFEFF' + csv;
}
