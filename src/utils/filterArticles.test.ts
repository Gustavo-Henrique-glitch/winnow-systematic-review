import { describe, it, expect } from 'vitest';
import { filterArticles } from './filterArticles';
import { parseBooleanQuery } from '../parsers/booleanParser';
import type { Article } from '../types/article';
import type { ArticleStatus, Filters } from '../store/useArticleStore';

const dummyArticles: Article[] = [
  {
    id: '1',
    title: 'Machine learning for schizophrenia relapse',
    abstract:
      'Background: passive sensing detects early relapse in patients. Methods: a cohort of n = 150 patients was followed using smartphone sensors and wearable devices for continuous monitoring.',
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
    abstract: 'Mood tracking with smartwatches in 40 patients with bipolar disorder over six months of follow-up.',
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
    abstract: 'Estudo pre-clinico em roedores utilizando labirinto aquatico para avaliar comportamento depressivo.',
    authors: ['Silva, P.'],
    year: 2018,
    doi: '10.1001/3',
    journal: 'Brain Res',
    keywords: ['animal model', 'depression'],
    rawRecord: '',
  },
  {
    id: '4',
    title: 'Systematic review of digital phenotyping for relapse prediction',
    abstract: 'We conducted a systematic review and meta-analysis following PRISMA guidelines.',
    authors: ['Lee, K.'],
    year: 2022,
    doi: '10.1001/4',
    journal: 'npj Digit Med',
    keywords: ['digital phenotyping'],
    rawRecord: '',
  },
];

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

describe('filterArticles', () => {
  it('returns all articles unchanged (original order) when filters are empty', () => {
    const res = filterArticles(dummyArticles, baseFilters, null, noMarks);
    expect(res.map((a) => a.id)).toEqual(['1', '2', '3', '4']);
  });

  describe('6a. Filtro por ano', () => {
    it('filters by yearFrom', () => {
      const filters = { ...baseFilters, yearFrom: 2020 };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '2', '4']);
    });

    it('filters by yearTo', () => {
      const filters = { ...baseFilters, yearTo: 2020 };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2', '3']);
    });

    it('filters by year range (yearFrom and yearTo)', () => {
      const filters = { ...baseFilters, yearFrom: 2019, yearTo: 2023 };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2', '4']);
    });
  });

  describe('6b. Filtro de exclusão', () => {
    it('excludes articles containing negative tag in title or abstract (case/accent insensitive)', () => {
      const filters = { ...baseFilters, excludeTerms: ['RATOS'] };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '2', '4']);
    });

    it('excludes with accent insensitive matching', () => {
      const filters = { ...baseFilters, excludeTerms: ['analise'] };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '2', '4']);
    });
  });

  describe('6c. Busca booleana', () => {
    it('filters by boolean AST with all scope', () => {
      const { ast } = parseBooleanQuery('relapse AND sensing');
      const filters = { ...baseFilters, scope: 'all' as const };
      const res = filterArticles(dummyArticles, filters, ast!, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1']);
    });

    it('filters by boolean AST with title scope', () => {
      const { ast } = parseBooleanQuery('wearable');
      const filters = { ...baseFilters, scope: 'title' as const };
      const res = filterArticles(dummyArticles, filters, ast!, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2']);
    });

    it('respects scope: fails when term is in abstract but scope is title', () => {
      const { ast } = parseBooleanQuery('smartwatches');
      const filters = { ...baseFilters, scope: 'title' as const };
      const res = filterArticles(dummyArticles, filters, ast!, noMarks);
      expect(res).toHaveLength(0);
    });
  });

  describe('Fase M3a — filtro por tipo de estudo', () => {
    it('shows only articles matching a selected study type', () => {
      const filters = { ...baseFilters, studyTypes: ['systematic_review' as const] };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['4']);
    });

    it('is inactive (shows everything) when studyTypes is empty', () => {
      const res = filterArticles(dummyArticles, baseFilters, null, noMarks);
      expect(res).toHaveLength(4);
    });
  });

  describe('Fase M3b — filtro por N de participantes', () => {
    it('filters by participantsMin, keeping articles with no detectable N', () => {
      // #1 has n=150, #2 has "40 ... patients", #3/#4 have no N at all (always pass)
      const filters = { ...baseFilters, participantsMin: 100 };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '3', '4']);
    });

    it('filters by participantsMax', () => {
      const filters = { ...baseFilters, participantsMax: 50 };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2', '3', '4']);
    });
  });

  describe('Fase M3c — filtro por termos obrigatórios (whitelist)', () => {
    it('keeps only articles containing at least one required term in the chosen field', () => {
      const filters = { ...baseFilters, requiredTerms: ['bipolar'], requiredTermsField: 'title' as const };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2']);
    });

    it('is OR between multiple required terms', () => {
      const filters = {
        ...baseFilters,
        requiredTerms: ['bipolar', 'schizophrenia'],
        requiredTermsField: 'title' as const,
      };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '2']);
    });
  });

  describe('Fase M3d — filtro por status de marcação', () => {
    it('hides excluded articles when "Excluídos" is unchecked', () => {
      const marks: Record<string, ArticleStatus> = { '2': 'exclude' };
      const filters: Filters = {
        ...baseFilters,
        statusFilter: { include: true, exclude: false, maybe: true, unmarked: true },
      };
      const res = filterArticles(dummyArticles, filters, null, marks);
      expect(res.map((a) => a.id)).toEqual(['1', '3', '4']);
    });

    it('shows only unmarked articles when only "Não marcados" is checked', () => {
      const marks: Record<string, ArticleStatus> = { '1': 'include', '2': 'exclude' };
      const filters: Filters = {
        ...baseFilters,
        statusFilter: { include: false, exclude: false, maybe: false, unmarked: true },
      };
      const res = filterArticles(dummyArticles, filters, null, marks);
      expect(res.map((a) => a.id)).toEqual(['3', '4']);
    });
  });

  describe('Fase M3e — filtro por idioma', () => {
    it('keeps only Portuguese-detected abstracts when language is "pt"', () => {
      const filters: Filters = { ...baseFilters, language: 'pt' };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['3']);
    });

    it('is inactive when language is "all"', () => {
      const res = filterArticles(dummyArticles, baseFilters, null, noMarks);
      expect(res).toHaveLength(4);
    });
  });

  describe('Fase M3f — ordenação', () => {
    it('sorts by title A-Z', () => {
      // Titles start with distinct first letters (Análise/Machine/Systematic/
      // Wearable) specifically so the expected order doesn't depend on
      // locale-collation edge cases around spaces/accents within a shared
      // prefix — only on plain first-letter alphabetical order.
      const filters: Filters = { ...baseFilters, sortBy: 'title-asc' };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['3', '1', '4', '2']);
    });

    it('sorts by title Z-A', () => {
      const filters: Filters = { ...baseFilters, sortBy: 'title-desc' };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['2', '4', '1', '3']);
    });

    it('sorts by year ascending', () => {
      const filters: Filters = { ...baseFilters, sortBy: 'year-asc' };
      const res = filterArticles(dummyArticles, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['3', '2', '4', '1']);
    });

    it('sorts by year descending, with undetected years parked at the end', () => {
      const withUndated: Article[] = [...dummyArticles, { ...dummyArticles[0], id: '5', year: null }];
      const filters: Filters = { ...baseFilters, sortBy: 'year-desc' };
      const res = filterArticles(withUndated, filters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '4', '2', '3', '5']);
    });

    it('preserves original order when sortBy is "original"', () => {
      const res = filterArticles(dummyArticles, baseFilters, null, noMarks);
      expect(res.map((a) => a.id)).toEqual(['1', '2', '3', '4']);
    });
  });

  describe('6e. Combinação de filtros', () => {
    it('combines year, exclude terms, and boolean query with AND semantics', () => {
      const { ast } = parseBooleanQuery('sensing');
      const filters: Filters = {
        ...baseFilters,
        query: 'sensing',
        scope: 'all',
        yearFrom: 2022,
        yearTo: 2025,
        excludeTerms: ['animal'],
      };

      const res = filterArticles(dummyArticles, filters, ast!, noMarks);
      // #1 has 2024, has "sensing", does not contain "animal" -> passes
      // #2 has 2020 -> rejected by yearFrom
      // #3 has 2018 -> rejected by yearFrom
      // #4 has 2022, but no "sensing" anywhere -> rejected by boolean query
      expect(res.map((a) => a.id)).toEqual(['1']);
    });
  });
});
