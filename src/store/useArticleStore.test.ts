import { describe, it, expect, beforeEach } from 'vitest';
import { useArticleStore } from './useArticleStore';
import type { Article } from '../types/article';

const sampleArticle: Article = {
  id: 'test-1',
  title: 'Sample Title',
  abstract: 'Sample Abstract',
  authors: ['Author, One'],
  year: 2024,
  doi: '10.1234/test',
  journal: 'Sample Journal',
  keywords: ['test', 'sample'],
  rawRecord: 'TY  - JOUR\nER  - ',
};

describe('useArticleStore', () => {
  beforeEach(() => {
    useArticleStore.getState().clearAll();
  });

  it('initializes with default empty state', () => {
    const state = useArticleStore.getState();
    expect(state.articles).toEqual([]);
    expect(state.sourceFileName).toBeNull();
    expect(state.marks).toEqual({});
    expect(state.selectedId).toBeNull();
    expect(state.filters).toEqual({
      query: '',
      scope: 'all',
      yearFrom: null,
      yearTo: null,
      excludeTerms: [],
    });
  });

  it('sets articles and selects first article by default', () => {
    useArticleStore.getState().setArticles([sampleArticle], 'test.ris');
    const state = useArticleStore.getState();
    expect(state.articles).toHaveLength(1);
    expect(state.sourceFileName).toBe('test.ris');
    expect(state.selectedId).toBe('test-1');
    expect(state.marks).toEqual({});
  });

  it('updates selectedId', () => {
    useArticleStore.getState().setSelectedId('article-123');
    expect(useArticleStore.getState().selectedId).toBe('article-123');
  });

  it('updates individual filters', () => {
    useArticleStore.getState().setFilter('query', 'test query');
    useArticleStore.getState().setFilter('yearFrom', 2020);
    useArticleStore.getState().setFilter('excludeTerms', ['animal', 'rat']);

    const state = useArticleStore.getState();
    expect(state.filters.query).toBe('test query');
    expect(state.filters.yearFrom).toBe(2020);
    expect(state.filters.excludeTerms).toEqual(['animal', 'rat']);
  });

  it('resets filters back to default', () => {
    useArticleStore.getState().setFilter('query', 'something');
    useArticleStore.getState().resetFilters();
    expect(useArticleStore.getState().filters.query).toBe('');
  });

  it('sets marks for articles', () => {
    useArticleStore.getState().setMark('art-1', 'include');
    useArticleStore.getState().setMark('art-2', 'exclude');
    useArticleStore.getState().setMark('art-3', 'maybe');

    const state = useArticleStore.getState();
    expect(state.marks['art-1']).toBe('include');
    expect(state.marks['art-2']).toBe('exclude');
    expect(state.marks['art-3']).toBe('maybe');
  });

  it('clears all state via clearAll', () => {
    useArticleStore.getState().setArticles([sampleArticle], 'test.ris');
    useArticleStore.getState().setMark('test-1', 'include');
    useArticleStore.getState().setFilter('query', 'test');

    useArticleStore.getState().clearAll();

    const state = useArticleStore.getState();
    expect(state.articles).toEqual([]);
    expect(state.sourceFileName).toBeNull();
    expect(state.marks).toEqual({});
    expect(state.selectedId).toBeNull();
    expect(state.filters.query).toBe('');
  });
});
