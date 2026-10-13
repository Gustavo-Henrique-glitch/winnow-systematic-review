import { describe, it, expect, beforeEach } from 'vitest';
import { useArticleStore, selectMarkedCount } from './useArticleStore';
import type { Article } from '../types/article';

const sampleArticle1: Article = {
  id: 'art-1',
  title: 'Sample Title 1',
  abstract: 'Sample Abstract 1',
  authors: ['Author, One'],
  year: 2024,
  doi: '10.1234/test1',
  journal: 'Sample Journal 1',
  keywords: ['test'],
  rawRecord: 'TY  - JOUR\nER  - ',
};

const sampleArticle2: Article = {
  id: 'art-2',
  title: 'Sample Title 2',
  abstract: 'Sample Abstract 2',
  authors: ['Author, Two'],
  year: 2023,
  doi: '10.1234/test2',
  journal: 'Sample Journal 2',
  keywords: ['sample'],
  rawRecord: 'TY  - JOUR\nER  - ',
};

const sampleArticle3: Article = {
  id: 'art-3',
  title: 'Sample Title 3',
  abstract: 'Sample Abstract 3',
  authors: ['Author, Three'],
  year: 2022,
  doi: '10.1234/test3',
  journal: 'Sample Journal 3',
  keywords: ['review'],
  rawRecord: 'TY  - JOUR\nER  - ',
};

const articleList = [sampleArticle1, sampleArticle2, sampleArticle3];

describe('useArticleStore', () => {
  beforeEach(() => {
    useArticleStore.getState().clearAll();
  });

  it('initializes with default empty state', () => {
    const state = useArticleStore.getState();
    expect(state.articles).toEqual([]);
    expect(state.sourceFileName).toBeNull();
    expect(state.marks).toEqual({});
    expect(state.undoStack).toEqual([]);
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
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    const state = useArticleStore.getState();
    expect(state.articles).toHaveLength(3);
    expect(state.sourceFileName).toBe('test.ris');
    expect(state.selectedId).toBe('art-1');
    expect(state.marks).toEqual({});
    expect(state.undoStack).toEqual([]);
  });

  it('marks article and auto-advances to next article in visible list', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');

    useArticleStore.getState().markArticle('art-1', 'include', articleList);
    let state = useArticleStore.getState();
    expect(state.marks['art-1']).toBe('include');
    expect(state.selectedId).toBe('art-2'); // Advanced to next!

    useArticleStore.getState().markArticle('art-2', 'exclude', articleList);
    state = useArticleStore.getState();
    expect(state.marks['art-2']).toBe('exclude');
    expect(state.selectedId).toBe('art-3'); // Advanced to next!

    // At end of list, stays on last article
    useArticleStore.getState().markArticle('art-3', 'maybe', articleList);
    state = useArticleStore.getState();
    expect(state.marks['art-3']).toBe('maybe');
    expect(state.selectedId).toBe('art-3');
  });

  it('undoes last marking with Ctrl+Z', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');

    useArticleStore.getState().markArticle('art-1', 'include', articleList);
    expect(useArticleStore.getState().marks['art-1']).toBe('include');
    expect(useArticleStore.getState().selectedId).toBe('art-2');

    // Undo
    useArticleStore.getState().undo();
    const state = useArticleStore.getState();
    expect(state.marks['art-1']).toBeNull();
    expect(state.selectedId).toBe('art-1'); // Restores selection
    expect(state.undoStack).toHaveLength(0);
  });

  it('supports up to 50 levels of undo history', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');

    for (let i = 0; i < 60; i++) {
      const status = i % 2 === 0 ? 'include' : 'exclude';
      useArticleStore.getState().markArticle('art-1', status);
    }

    const state = useArticleStore.getState();
    expect(state.undoStack.length).toBeLessThanOrEqual(50);
  });

  it('navigates prev and next through visible articles', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    expect(useArticleStore.getState().selectedId).toBe('art-1');

    useArticleStore.getState().navigateArticle('next', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-2');

    useArticleStore.getState().navigateArticle('next', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-3');

    // Boundary at end
    useArticleStore.getState().navigateArticle('next', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-3');

    // Prev
    useArticleStore.getState().navigateArticle('prev', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-2');

    useArticleStore.getState().navigateArticle('prev', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-1');

    // Boundary at start
    useArticleStore.getState().navigateArticle('prev', articleList);
    expect(useArticleStore.getState().selectedId).toBe('art-1');
  });

  it('clears all state via clearAll', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    useArticleStore.getState().markArticle('art-1', 'include', articleList);
    useArticleStore.getState().setFilter('query', 'test');

    useArticleStore.getState().clearAll();

    const state = useArticleStore.getState();
    expect(state.articles).toEqual([]);
    expect(state.sourceFileName).toBeNull();
    expect(state.marks).toEqual({});
    expect(state.undoStack).toEqual([]);
    expect(state.selectedId).toBeNull();
    expect(state.filters.query).toBe('');
  });

  it('selectMarkedCount counts only non-null marks (M1c)', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    expect(selectMarkedCount(useArticleStore.getState())).toBe(0);

    useArticleStore.getState().markArticle('art-1', 'include', articleList);
    useArticleStore.getState().markArticle('art-2', 'exclude', articleList);
    expect(selectMarkedCount(useArticleStore.getState())).toBe(2);

    useArticleStore.getState().markArticle('art-1', null, articleList);
    expect(selectMarkedCount(useArticleStore.getState())).toBe(1);
  });
});
