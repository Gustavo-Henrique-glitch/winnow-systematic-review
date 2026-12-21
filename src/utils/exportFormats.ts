import Papa from 'papaparse';
import type { Article } from '../types/article';
import type { ArticleStatus } from '../store/useArticleStore';
import type { MessageKey } from '../i18n';

export type ExportScope = 'includeOnly' | 'includeAndMaybe' | 'allMarked';

export type ExportFormat = 'ris' | 'bibtex' | 'endnote' | 'medline' | 'csv';

export interface ExportFormatInfo {
  id: ExportFormat;
  extension: string;
  labelKey: MessageKey;
  mime: string;
}

/** The five literature formats Winnow can export to. */
export const EXPORT_FORMATS: ExportFormatInfo[] = [
  { id: 'ris', extension: 'ris', labelKey: 'export.formatRis', mime: 'text/plain;charset=utf-8' },
  { id: 'bibtex', extension: 'bib', labelKey: 'export.formatBibtex', mime: 'application/x-bibtex;charset=utf-8' },
  { id: 'endnote', extension: 'enw', labelKey: 'export.formatEndnote', mime: 'text/plain;charset=utf-8' },
  { id: 'medline', extension: 'nbib', labelKey: 'export.formatMedline', mime: 'text/plain;charset=utf-8' },
  { id: 'csv', extension: 'csv', labelKey: 'export.formatCsv', mime: 'text/csv;charset=utf-8' },
];

export type ExportItem = { article: Article; status: NonNullable<ArticleStatus> };

/** Filters articles based on export scope and current marks. */
export function getArticlesForExport(
  articles: Article[],
  marks: Record<string, ArticleStatus>,
  scope: ExportScope,
): ExportItem[] {
  const result: ExportItem[] = [];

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

/** Generates an export string for any supported format. */
export function generateExport(format: ExportFormat, items: ExportItem[]): string {
  switch (format) {
    case 'bibtex':
      return generateBibtexExport(items);
    case 'endnote':
      return generateEndnoteExport(items);
    case 'medline':
      return generateMedlineExport(items);
    case 'csv':
      return generateCsvExport(items);
    case 'ris':
    default:
      return generateRisExport(items);
  }
}

/**
 * RIS export: UTF-8 without BOM, CRLF line endings.
 * Fields: TY (JOUR), TI, AU (each line), PY, AB, JO, DO, KW (each line), ER.
 */
export function generateRisExport(items: ExportItem[]): string {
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
      // Preserve paragraph breaks as blank-line-separated RIS continuations
      // so a re-import reconstructs the same paragraphs.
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
    for (const keyword of article.keywords) {
      if (keyword) {
        ris += `KW  - ${keyword}${crlf}`;
      }
    }
    ris += `ER  - ${crlf}${crlf}`;
  }

  return ris;
}

function bibtexEscape(value: string): string {
  return value
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([{}])/g, '\\$1')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

function bibtexKey(article: Article, used: Set<string>): string {
  const firstAuthor = article.authors[0] ?? '';
  const family = firstAuthor.includes(',')
    ? firstAuthor.split(',')[0]
    : (firstAuthor.split(/\s+/).pop() ?? '');
  const cleanFamily = family
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const year = article.year ?? 'nd';
  const titleWord =
    article.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/\s+/)
      .find((word) => word.replace(/[^a-z]/g, '').length > 3)
      ?.replace(/[^a-z]/g, '') ?? 'study';

  const base = `${cleanFamily || 'article'}${year}${titleWord}`;
  let key = base;
  let suffix = 2;
  while (used.has(key)) {
    key = `${base}-${suffix++}`;
  }
  used.add(key);
  return key;
}

/** BibTeX export: one `@article{...}` entry per article. */
export function generateBibtexExport(items: ExportItem[]): string {
  const usedKeys = new Set<string>();
  const entries: string[] = [];

  for (const { article } of items) {
    const fields: string[] = [];
    if (article.title) fields.push(`  title = {${bibtexEscape(article.title)}}`);
    if (article.authors.length > 0) {
      fields.push(`  author = {${article.authors.map(bibtexEscape).join(' and ')}}`);
    }
    if (article.year !== null) fields.push(`  year = {${article.year}}`);
    if (article.journal) fields.push(`  journal = {${bibtexEscape(article.journal)}}`);
    if (article.doi) fields.push(`  doi = {${bibtexEscape(article.doi)}}`);
    if (article.keywords.length > 0) {
      fields.push(`  keywords = {${article.keywords.map(bibtexEscape).join(', ')}}`);
    }
    if (article.abstract) fields.push(`  abstract = {${bibtexEscape(article.abstract)}}`);

    entries.push(`@article{${bibtexKey(article, usedKeys)},\n${fields.join(',\n')}\n}`);
  }

  return entries.length > 0 ? `${entries.join('\n\n')}\n` : '';
}

/** EndNote tagged export (`%0 Journal Article`, `%T`, `%A`, ...). */
export function generateEndnoteExport(items: ExportItem[]): string {
  const records: string[] = [];

  for (const { article } of items) {
    const lines: string[] = ['%0 Journal Article'];
    if (article.title) lines.push(`%T ${article.title}`);
    for (const author of article.authors) {
      if (author) lines.push(`%A ${author}`);
    }
    if (article.year !== null) lines.push(`%D ${article.year}`);
    if (article.journal) lines.push(`%J ${article.journal}`);
    if (article.doi) lines.push(`%R ${article.doi}`);
    for (const keyword of article.keywords) {
      if (keyword) lines.push(`%K ${keyword}`);
    }
    if (article.abstract) lines.push(`%X ${article.abstract.replace(/\s*\n\s*/g, ' ')}`);
    records.push(lines.join('\n'));
  }

  return records.length > 0 ? `${records.join('\n\n')}\n\n` : '';
}

/** PubMed/MEDLINE tagged export (`TI  - ...`, `AU  - ...`). */
export function generateMedlineExport(items: ExportItem[]): string {
  const records: string[] = [];

  for (const { article } of items) {
    const lines: string[] = [];
    if (article.title) lines.push(`TI  - ${article.title}`);
    for (const author of article.authors) {
      if (author) lines.push(`AU  - ${author}`);
    }
    if (article.year !== null) lines.push(`DP  - ${article.year}`);
    if (article.journal) lines.push(`JT  - ${article.journal}`);
    if (article.doi) lines.push(`LID - ${article.doi} [doi]`);
    if (article.abstract) lines.push(`AB  - ${article.abstract.replace(/\s*\n\s*/g, ' ')}`);
    for (const keyword of article.keywords) {
      if (keyword) lines.push(`OT  - ${keyword}`);
    }
    records.push(lines.join('\n'));
  }

  return records.length > 0 ? `${records.join('\n\n')}\n` : '';
}

/**
 * CSV export with UTF-8 BOM and papaparse escaping.
 * Columns: id, status, title, authors, year, journal, doi, abstract, keywords.
 */
export function generateCsvExport(items: ExportItem[]): string {
  const data = items.map(({ article, status }) => ({
    id: article.id,
    status,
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

  // UTF-8 BOM prefix for Microsoft Excel compatibility.
  return '\uFEFF' + csv;
}
