import Papa from 'papaparse';
import { createArticle, extractYearFromText } from './articleFactory';
import type { Article } from '../types/article';

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, '_');
}

function pick(row: Record<string, string>, names: string[]): string {
  for (const name of names) {
    const value = row[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim();
    }
  }
  return '';
}

/**
 * Parses CSV files. Expects a header row; recognizes the columns written by
 * Winnow's CSV export (`title`, `authors`, `year`, `journal`, `doi`,
 * `abstract`, `keywords`) and a few common synonyms.
 */
export function parseCsvString(content: string): Article[] {
  const normalized = content.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, string>>(normalized, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: normalizeHeader,
  });

  const articles: Article[] = [];
  for (const rawRow of parsed.data) {
    const row: Record<string, string> = {};
    for (const [key, value] of Object.entries(rawRow)) {
      row[normalizeHeader(key)] = value ?? '';
    }

    const title = pick(row, ['title', 'titulo', 'título', 'article_title']);
    if (!title) continue;

    const authors = pick(row, ['authors', 'author', 'autores'])
      .split(/\s*;\s*|\s+and\s+/i)
      .map((author) => author.trim())
      .filter(Boolean);
    const keywords = pick(row, ['keywords', 'keyword', 'palavras_chave', 'palavras-chave'])
      .split(/\s*;\s*/)
      .map((keyword) => keyword.trim())
      .filter(Boolean);

    articles.push(
      createArticle({
        title,
        abstract: pick(row, ['abstract', 'resumo']),
        authors,
        year: extractYearFromText(pick(row, ['year', 'pub_year', 'publication_year', 'ano'])),
        doi: pick(row, ['doi']),
        journal: pick(row, ['journal', 'publication', 'periodico', 'periódico', 'revista']),
        keywords,
        rawRecord: '',
      }),
    );
  }

  return articles;
}
