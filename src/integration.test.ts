import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseRisBuffer } from './parsers/risParser';
import { filterArticles } from './utils/filterArticles';
import { parseBooleanQuery } from './parsers/booleanParser';
import {
  getArticlesForExport,
  generateRisExport,
  generateCsvExport,
} from './utils/exportFormats';
import type { ArticleStatus, Filters } from './store/useArticleStore';

const baseFilters: Filters = {
  query: '',
  scope: 'all',
  yearFrom: null,
  yearTo: null,
  excludeTerms: [],
  studyTypes: [],
  participantsMin: null,
  participantsMax: null,
  requiredTerms: [],
  requiredTermsField: 'abstract',
  statusFilter: { include: true, exclude: true, maybe: true, unmarked: true },
  language: 'all',
  sortBy: 'original',
};
const noMarks: Record<string, ArticleStatus> = {};

describe('End-to-End Workflow with Realistic RIS File', () => {
  const fixturePath = path.resolve(__dirname, '../test-fixtures/sample.ris');
  const buffer = fs.readFileSync(fixturePath);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

  it('1. Parses realistic 10-article RIS dataset accurately', () => {
    const articles = parseRisBuffer(arrayBuffer);
    expect(articles).toHaveLength(10);

    // Verify first article fields
    const first = articles[0];
    expect(first.title).toContain('Digital phenotyping');
    expect(first.authors).toEqual(['Smith, John A.', 'Jones, Maria B.', 'Williams, Robert C.']);
    expect(first.year).toBe(2024);
    expect(first.doi).toBe('10.1016/j.schres.2024.03.001');
    expect(first.journal).toBe('Schizophrenia Research');
    expect(first.keywords).toContain('digital phenotyping');
    expect(first.keywords).toContain('relapse prediction');
  });

  it('2. Filters dataset using boolean query "digital phenotyping" AND relapse', () => {
    const articles = parseRisBuffer(arrayBuffer);
    const { ast } = parseBooleanQuery('"digital phenotyping" AND relapse');
    expect(ast).toBeTruthy();

    const filtered = filterArticles(
      articles,
      { ...baseFilters, query: '"digital phenotyping" AND relapse' },
      ast!,
      noMarks,
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toContain('Digital phenotyping');
  });

  it('3. Filters dataset by year range [2022, 2024]', () => {
    const articles = parseRisBuffer(arrayBuffer);
    const filtered = filterArticles(
      articles,
      { ...baseFilters, yearFrom: 2022, yearTo: 2024 },
      null,
      noMarks,
    );

    expect(filtered.length).toBeGreaterThan(0);
    for (const a of filtered) {
      expect(a.year).toBeGreaterThanOrEqual(2022);
      expect(a.year).toBeLessThanOrEqual(2024);
    }
  });

  it('4. Filters dataset using negative exclusion terms', () => {
    const articles = parseRisBuffer(arrayBuffer);
    // Exclude "wearable"
    const filtered = filterArticles(
      articles,
      { ...baseFilters, excludeTerms: ['wearable'] },
      null,
      noMarks,
    );

    for (const a of filtered) {
      expect(a.title.toLowerCase()).not.toContain('wearable');
      expect(a.abstract.toLowerCase()).not.toContain('wearable');
    }
  });

  it('5. Marks articles and exports to valid RIS and CSV', () => {
    const articles = parseRisBuffer(arrayBuffer);
    const marks: Record<string, ArticleStatus> = {
      [articles[0].id]: 'include',
      [articles[1].id]: 'maybe',
      [articles[2].id]: 'exclude',
    };

    // Export only included
    const includedOnly = getArticlesForExport(articles, marks, 'includeOnly');
    expect(includedOnly).toHaveLength(1);

    const risExport = generateRisExport(includedOnly);
    expect(risExport).toContain('TY  - JOUR\r\n');
    expect(risExport).toContain('TI  - Digital phenotyping');
    expect(risExport).toContain('ER  - \r\n\r\n');

    // Export CSV with BOM
    const csvExport = generateCsvExport(includedOnly);
    expect(csvExport.charCodeAt(0)).toBe(0xfeff); // UTF-8 BOM
    expect(csvExport).toContain('Digital phenotyping');
    expect(csvExport).toContain('Smith, John A.; Jones, Maria B.; Williams, Robert C.');
  });
});
