import { describe, it, expect } from 'vitest';
import Papa from 'papaparse';
import {
  getArticlesForExport,
  generateRisExport,
  generateCsvExport,
} from './exportFormats';
import { parseRisString } from '../parsers/risParser';
import type { Article } from '../types/article';
import type { ArticleStatus } from '../store/useArticleStore';

const dummyArticles: Article[] = [
  {
    id: '1',
    title: 'Paper One, with comma',
    abstract: 'Abstract with "quotes" and line\nbreak',
    authors: ['Smith, John', 'Doe, Jane'],
    year: 2024,
    doi: '10.1000/1',
    journal: 'Journal One',
    keywords: ['kw1', 'kw2'],
    rawRecord: '',
  },
  {
    id: '2',
    title: 'Paper Two',
    abstract: 'Abstract Two',
    authors: ['Williams, Bob'],
    year: 2023,
    doi: '10.1000/2',
    journal: 'Journal Two',
    keywords: ['kw3'],
    rawRecord: '',
  },
  {
    id: '3',
    title: 'Paper Three',
    abstract: 'Abstract Three',
    authors: ['Taylor, Ann'],
    year: 2022,
    doi: '10.1000/3',
    journal: 'Journal Three',
    keywords: ['kw4'],
    rawRecord: '',
  },
];

const marks: Record<string, ArticleStatus> = {
  '1': 'include',
  '2': 'maybe',
  '3': 'exclude',
};

describe('exportFormats', () => {
  describe('getArticlesForExport', () => {
    it('returns only included articles for scope "includeOnly"', () => {
      const items = getArticlesForExport(dummyArticles, marks, 'includeOnly');
      expect(items).toHaveLength(1);
      expect(items[0].article.id).toBe('1');
    });

    it('returns included and maybe articles for scope "includeAndMaybe"', () => {
      const items = getArticlesForExport(dummyArticles, marks, 'includeAndMaybe');
      expect(items).toHaveLength(2);
      expect(items.map((i) => i.article.id)).toEqual(['1', '2']);
    });

    it('returns all marked articles for scope "allMarked"', () => {
      const items = getArticlesForExport(dummyArticles, marks, 'allMarked');
      expect(items).toHaveLength(3);
      expect(items.map((i) => i.article.id)).toEqual(['1', '2', '3']);
    });
  });

  describe('generateRisExport', () => {
    it('generates valid RIS with CRLF line breaks and no BOM', () => {
      const items = getArticlesForExport(dummyArticles, marks, 'includeOnly');
      const ris = generateRisExport(items);

      // No BOM
      expect(ris.startsWith('\uFEFF')).toBe(false);

      // CRLF line endings
      expect(ris).toContain('\r\n');
      expect(ris).toContain('TY  - JOUR\r\n');
      expect(ris).toContain('TI  - Paper One, with comma\r\n');
      expect(ris).toContain('AU  - Smith, John\r\n');
      expect(ris).toContain('AU  - Doe, Jane\r\n');
      expect(ris).toContain('PY  - 2024\r\n');
      expect(ris).toContain('JO  - Journal One\r\n');
      expect(ris).toContain('DO  - 10.1000/1\r\n');
      expect(ris).toContain('KW  - kw1\r\n');
      expect(ris).toContain('KW  - kw2\r\n');
      expect(ris).toContain('ER  - \r\n\r\n');
    });

    it('round-trips a multi-paragraph abstract through export and re-import (A2)', () => {
      const article: Article = {
        id: '1',
        title: 'Structured Abstract Paper',
        abstract: 'Background: context here.\nMethods: what we did.\nResults: what we found.',
        authors: [],
        year: 2024,
        doi: '',
        journal: '',
        keywords: [],
        rawRecord: '',
      };
      const items = [{ article, status: 'include' as const }];
      const ris = generateRisExport(items);

      // No raw "\n" written inside what should be the AB field's own line.
      expect(ris).not.toMatch(/AB {2}- [^\r\n]*\n[^\r]/);

      const reimported = parseRisString(ris);
      expect(reimported).toHaveLength(1);
      expect(reimported[0].abstract).toBe(article.abstract);
    });
  });

  describe('generateCsvExport', () => {
    it('generates valid CSV with UTF-8 BOM and correct papaparse escaping', () => {
      const items = getArticlesForExport(dummyArticles, marks, 'includeOnly');
      const csv = generateCsvExport(items);

      // Has UTF-8 BOM
      expect(csv.startsWith('\uFEFF')).toBe(true);

      // Strip BOM and parse with papaparse to test integrity
      const rawCsv = csv.slice(1);
      const parsed = Papa.parse<{
        id: string;
        status: string;
        title: string;
        authors: string;
        year: string;
        journal: string;
        doi: string;
        abstract: string;
        keywords: string;
      }>(rawCsv, { header: true });

      expect(parsed.data).toHaveLength(1);
      const row = parsed.data[0];
      expect(row.id).toBe('1');
      expect(row.status).toBe('include');
      expect(row.title).toBe('Paper One, with comma');
      expect(row.authors).toBe('Smith, John; Doe, Jane');
      expect(row.year).toBe('2024');
      expect(row.journal).toBe('Journal One');
      expect(row.doi).toBe('10.1000/1');
      expect(row.abstract).toContain('Abstract with "quotes"');
      expect(row.keywords).toBe('kw1; kw2');
    });
  });
});
