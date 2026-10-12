import { describe, it, expect } from 'vitest';
import { filterArticles } from './filterArticles';
import { parseBooleanQuery } from '../parsers/booleanParser';
import type { Article } from '../types/article';
import type { Filters } from '../store/useArticleStore';

const dummyArticles: Article[] = [
  {
    id: '1',
    title: 'Machine learning for schizophrenia relapse',
    abstract: 'Passive sensing detects early relapse in patients.',
    authors: ['Smith, J.'],
    year: 2024,
    doi: '10.1001/1',
    journal: 'Schizophr Res',
    keywords: ['machine learning', 'relapse'],
    rawRecord: '',
  },
  {
    id: '2',
    title: 'Wearable devices in bipolar disorder',
    abstract: 'Mood tracking with smartwatches in bipolar patients.',
    authors: ['Jones, M.'],
    year: 2020,
    doi: '10.1001/2',
    journal: 'Bipolar Disord',
    keywords: ['wearables', 'bipolar'],
    rawRecord: '',
  },
  {
    id: '3',
    title: 'Análise de dados em depressão animal (ratos)',
    abstract: 'Estudo pré-clínico em roedores utilizando labirinto aquático.',
    authors: ['Silva, P.'],
    year: 2018,
    doi: '10.1001/3',
    journal: 'Brain Res',
    keywords: ['animal model', 'depression'],
    rawRecord: '',
  },
];

const baseFilters: Filters = {
  query: '',
  scope: 'all',
  yearFrom: null,
  yearTo: null,
  excludeTerms: [],
};

describe('filterArticles', () => {
  it('returns all articles when filters are empty', () => {
    const res = filterArticles(dummyArticles, baseFilters, null);
    expect(res).toHaveLength(3);
  });

  describe('6a. Filtro por ano', () => {
    it('filters by yearFrom', () => {
      const filters = { ...baseFilters, yearFrom: 2020 };
      const res = filterArticles(dummyArticles, filters, null);
      expect(res.map((a) => a.id)).toEqual(['1', '2']);
    });

    it('filters by yearTo', () => {
      const filters = { ...baseFilters, yearTo: 2020 };
      const res = filterArticles(dummyArticles, filters, null);
      expect(res.map((a) => a.id)).toEqual(['2', '3']);
    });

    it('filters by year range (yearFrom and yearTo)', () => {
      const filters = { ...baseFilters, yearFrom: 2019, yearTo: 2023 };
      const res = filterArticles(dummyArticles, filters, null);
      expect(res.map((a) => a.id)).toEqual(['2']);
    });
  });

  describe('6b. Filtro de exclusão', () => {
    it('excludes articles containing negative tag in title or abstract (case/accent insensitive)', () => {
      // Excludes article 3 which has "ratos" in title and "roedores" in abstract
      const filters = { ...baseFilters, excludeTerms: ['RATOS'] };
      const res = filterArticles(dummyArticles, filters, null);
      expect(res.map((a) => a.id)).toEqual(['1', '2']);
    });

    it('excludes with accent insensitive matching', () => {
      // "analise" matches "Análise"
      const filters = { ...baseFilters, excludeTerms: ['analise'] };
      const res = filterArticles(dummyArticles, filters, null);
      expect(res.map((a) => a.id)).toEqual(['1', '2']);
    });
  });

  describe('6c. Busca booleana', () => {
    it('filters by boolean AST with all scope', () => {
      const { ast } = parseBooleanQuery('relapse AND sensing');
      const filters = { ...baseFilters, scope: 'all' as const };
      const res = filterArticles(dummyArticles, filters, ast!);
      expect(res.map((a) => a.id)).toEqual(['1']);
    });

    it('filters by boolean AST with title scope', () => {
      const { ast } = parseBooleanQuery('wearable');
      const filters = { ...baseFilters, scope: 'title' as const };
      const res = filterArticles(dummyArticles, filters, ast!);
      expect(res.map((a) => a.id)).toEqual(['2']);
    });

    it('respects scope: fails when term is in abstract but scope is title', () => {
      const { ast } = parseBooleanQuery('smartwatches'); // in abstract of #2, not title
      const filters = { ...baseFilters, scope: 'title' as const };
      const res = filterArticles(dummyArticles, filters, ast!);
      expect(res).toHaveLength(0);
    });
  });

  describe('6e. Combinação de filtros', () => {
    it('combines year, exclude terms, and boolean query with AND semantics', () => {
      const { ast } = parseBooleanQuery('disorder OR relapse');
      const filters: Filters = {
        query: 'disorder OR relapse',
        scope: 'all',
        yearFrom: 2022,
        yearTo: 2025,
        excludeTerms: ['animal'],
      };

      const res = filterArticles(dummyArticles, filters, ast!);
      // #1 has 2024, has "relapse", does not contain "animal" -> passes
      // #2 has 2020 -> rejected by yearFrom
      // #3 has 2018 -> rejected by yearFrom
      expect(res.map((a) => a.id)).toEqual(['1']);
    });
  });
});
