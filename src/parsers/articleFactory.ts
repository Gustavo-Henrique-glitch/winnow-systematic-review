import { v4 as uuidv4 } from 'uuid';
import type { Article } from '../types/article';

export interface RawArticleFields {
  title?: string;
  abstract?: string;
  authors?: string[];
  year?: number | null;
  doi?: string;
  journal?: string;
  keywords?: string[];
  rawRecord?: string;
}

function clean(value: string | undefined): string {
  return (value ?? '').trim().normalize('NFC');
}

/** Builds a normalized Article with a fresh id and deduplicated lists. */
export function createArticle(fields: RawArticleFields): Article {
  const authors = [...new Set((fields.authors ?? []).map(clean).filter(Boolean))];
  const keywords = [...new Set((fields.keywords ?? []).map(clean).filter(Boolean))];

  return {
    id: uuidv4(),
    title: clean(fields.title),
    abstract: clean(fields.abstract),
    authors,
    year: fields.year ?? null,
    doi: clean(fields.doi),
    journal: clean(fields.journal),
    keywords,
    rawRecord: (fields.rawRecord ?? '').normalize('NFC'),
  };
}

/** Extracts a plausible publication year (1900-2099) from free text. */
export function extractYearFromText(value: string): number | null {
  const match = /\b((?:19|20)\d{2})\b/.exec(value);
  return match ? parseInt(match[1], 10) : null;
}

/** Splits a keyword string on semicolons or commas, trimming and dropping blanks. */
export function splitKeywords(value: string): string[] {
  return value
    .split(/;\s*|,\s*/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}
