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
      studyTypes: [],
      participantsMin: null,
      participantsMax: null,
      requiredTerms: [],
      requiredTermsField: 'abstract',
      statusFilter: { include: true, exclude: true, maybe: true, unmarked: true },
      language: 'all',
      sortBy: 'original',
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
    useArticleStore.getState().setTranslation('art-1', 'abstract', 'texto traduzido');

    useArticleStore.getState().clearAll();

    const state = useArticleStore.getState();
    expect(state.articles).toEqual([]);
    expect(state.sourceFileName).toBeNull();
    expect(state.marks).toEqual({});
    expect(state.undoStack).toEqual([]);
    expect(state.selectedId).toBeNull();
    expect(state.filters.query).toBe('');
    expect(state.translationCache).toEqual({});
  });

  it('setTranslation caches title/abstract translations per article independently', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');

    useArticleStore.getState().setTranslation('art-1', 'abstract', 'resumo traduzido');
    useArticleStore.getState().setTranslation('art-1', 'title', 'titulo traduzido');
    useArticleStore.getState().setTranslation('art-2', 'abstract', 'outro resumo');

    const state = useArticleStore.getState();
    expect(state.translationCache['art-1']).toEqual({
      abstract: 'resumo traduzido',
      title: 'titulo traduzido',
    });
    expect(state.translationCache['art-2']).toEqual({ abstract: 'outro resumo' });
    expect(state.translationCache['art-3']).toBeUndefined();
  });

  it('setTranslation cache is cleared when a new file is imported', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    useArticleStore.getState().setTranslation('art-1', 'abstract', 'resumo traduzido');
    expect(useArticleStore.getState().translationCache['art-1']).toBeDefined();

    useArticleStore.getState().setArticles(articleList, 'test2.ris');
    expect(useArticleStore.getState().translationCache).toEqual({});
  });

  it('markArticlesBulk marks many articles as one undoable step', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');

    useArticleStore.getState().markArticlesBulk(['art-1', 'art-2', 'art-3'], 'include');
    let state = useArticleStore.getState();
    expect(state.marks['art-1']).toBe('include');
    expect(state.marks['art-2']).toBe('include');
    expect(state.marks['art-3']).toBe('include');
    expect(state.undoStack).toHaveLength(1); // one entry, not three

    // A single undo reverts the whole batch atomically.
    useArticleStore.getState().undo();
    state = useArticleStore.getState();
    expect(state.marks['art-1']).toBeNull();
    expect(state.marks['art-2']).toBeNull();
    expect(state.marks['art-3']).toBeNull();
    expect(state.undoStack).toHaveLength(0);
  });

  it('markArticlesBulk restores each article to its own prior status on undo', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    useArticleStore.getState().markArticle('art-1', 'exclude', articleList);
    useArticleStore.getState().markArticle('art-2', 'maybe', articleList);
    // art-3 stays unmarked

    useArticleStore.getState().markArticlesBulk(['art-1', 'art-2', 'art-3'], 'include');
    let state = useArticleStore.getState();
    expect(state.marks['art-1']).toBe('include');
    expect(state.marks['art-2']).toBe('include');
    expect(state.marks['art-3']).toBe('include');

    useArticleStore.getState().undo();
    state = useArticleStore.getState();
    expect(state.marks['art-1']).toBe('exclude'); // back to its own prior status
    expect(state.marks['art-2']).toBe('maybe');
    expect(state.marks['art-3']).toBeNull();
  });

  it('markArticlesBulk skips articles already at the target status, no-ops if none change', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    useArticleStore.getState().markArticle('art-1', 'include', articleList);

    // art-1 already 'include' — only art-2 should actually change.
    useArticleStore.getState().markArticlesBulk(['art-1', 'art-2'], 'include');
    let state = useArticleStore.getState();
    expect(state.undoStack).toHaveLength(2); // the earlier single mark + this bulk one

    const lastEntry = state.undoStack[state.undoStack.length - 1];
    expect(lastEntry.changes).toHaveLength(1);
    expect(lastEntry.changes[0].articleId).toBe('art-2');

    // Re-applying the same bulk action with nothing left to change is a no-op.
    const stackLengthBefore = useArticleStore.getState().undoStack.length;
    useArticleStore.getState().markArticlesBulk(['art-1', 'art-2'], 'include');
    state = useArticleStore.getState();
    expect(state.undoStack).toHaveLength(stackLengthBefore);
  });

  it('selectMarkedCount counts only non-null marks', () => {
    useArticleStore.getState().setArticles(articleList, 'test.ris');
    expect(selectMarkedCount(useArticleStore.getState())).toBe(0);

    useArticleStore.getState().markArticle('art-1', 'include', articleList);
    useArticleStore.getState().markArticle('art-2', 'exclude', articleList);
    expect(selectMarkedCount(useArticleStore.getState())).toBe(2);

    useArticleStore.getState().markArticle('art-1', null, articleList);
    expect(selectMarkedCount(useArticleStore.getState())).toBe(1);
  });

  it('resets filters when a new file is imported', () => {
    useArticleStore.getState().setArticles(articleList, 'first.ris');
    useArticleStore.getState().setFilter('query', 'relapse');
    useArticleStore.getState().setFilter('yearFrom', 2020);

    useArticleStore.getState().setArticles(articleList, 'second.ris');

    const state = useArticleStore.getState();
    expect(state.filters.query).toBe('');
    expect(state.filters.yearFrom).toBeNull();
    expect(state.sourceFileName).toBe('second.ris');
  });
});
