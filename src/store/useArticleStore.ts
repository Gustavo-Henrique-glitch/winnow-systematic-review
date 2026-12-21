import { create } from 'zustand';
import type { Article } from '../types/article';
import type { StudyType } from '../parsers/studyTypeDetector';

export type ArticleStatus = 'include' | 'exclude' | 'maybe' | null;

/** "Mark status" filter: which mark statuses are visible. */
export type StatusFilter = {
  include: boolean;
  exclude: boolean;
  maybe: boolean;
  unmarked: boolean;
};

export type Filters = {
  query: string; // boolean expression
  scope: 'all' | 'title' | 'abstract' | 'keywords';
  yearFrom: number | null;
  yearTo: number | null;
  excludeTerms: string[];

  // Advanced filters (ANDed with the ones above; each is inactive at its
  // default value, except statusFilter which starts with everything visible).
  studyTypes: StudyType[];
  participantsMin: number | null;
  participantsMax: number | null;
  requiredTerms: string[];
  requiredTermsField: 'title' | 'abstract' | 'keywords';
  statusFilter: StatusFilter;
  /** 'all' or an ISO 639-1 language code detected on the article. */
  language: string;
  sortBy: 'original' | 'title-asc' | 'title-desc' | 'year-asc' | 'year-desc';
};

/** Cached translation for one article's title/abstract/keywords in the current language. */
export type ArticleTranslation = {
  title?: string;
  abstract?: string;
  keywords?: string[];
};

export type TranslationField = 'title' | 'abstract' | 'keywords';

/**
 * One undo step. `changes` holds every article whose mark changed in this
 * step, so a single undo() reverts a single mark or a whole bulk action
 * atomically. undo() focuses the first changed article.
 */
export interface HistoryEntry {
  changes: { articleId: string; previousStatus: ArticleStatus }[];
  newStatus: ArticleStatus;
}

export type ArticleStore = {
  // Data
  articles: Article[];
  sourceFileName: string | null;

  // Marks (map by id for O(1) lookup)
  marks: Record<string, ArticleStatus>;

  // Undo history (minimum 50 levels)
  undoStack: HistoryEntry[];

  // Whether there are marks not yet exported.
  hasUnsavedMarks: boolean;

  // Filters
  filters: Filters;

  // Selection
  selectedId: string | null;

  // Per-article translation cache (cleared on a new import).
  translationCache: Record<string, ArticleTranslation>;

  // Actions
  setArticles: (articles: Article[], sourceFileName: string) => void;
  setSelectedId: (id: string | null) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  resetFilters: () => void;
  setMark: (id: string, status: ArticleStatus) => void;
  markArticle: (id: string, status: ArticleStatus, visibleArticles?: Article[]) => void;
  /** Marks many articles at once as a single undoable step. */
  markArticlesBulk: (ids: string[], status: ArticleStatus) => void;
  undo: () => void;
  navigateArticle: (direction: 'prev' | 'next', visibleArticles: Article[]) => void;
  setHasUnsavedMarks: (val: boolean) => void;
  setTranslation: (articleId: string, field: TranslationField, text: string | string[]) => void;
  clearTranslations: () => void;
  clearAll: () => void;
};

const initialFilters: Filters = {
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

const MAX_UNDO_LEVELS = 50;

/**
 * Builds the HistoryEntry for marking `ids` as `status`, skipping any
 * article already at that status (so re-applying the same bulk action
 * twice doesn't record a no-op history step). Returns null when nothing
 * would actually change.
 */
function buildHistoryEntry(
  marks: Record<string, ArticleStatus>,
  ids: string[],
  status: ArticleStatus,
): HistoryEntry | null {
  const changes: HistoryEntry['changes'] = [];
  for (const id of ids) {
    const previousStatus = marks[id] ?? null;
    if (previousStatus !== status) {
      changes.push({ articleId: id, previousStatus });
    }
  }
  return changes.length > 0 ? { changes, newStatus: status } : null;
}

function pushUndo(stack: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const next = [...stack, entry];
  if (next.length > MAX_UNDO_LEVELS) {
    next.shift();
  }
  return next;
}

export const useArticleStore = create<ArticleStore>((set) => ({
  articles: [],
  sourceFileName: null,
  marks: {},
  undoStack: [],
  hasUnsavedMarks: false,
  filters: initialFilters,
  selectedId: null,
  translationCache: {},

  setArticles: (articles, sourceFileName) =>
    set({
      articles,
      sourceFileName,
      marks: {},
      undoStack: [],
      hasUnsavedMarks: false,
      filters: initialFilters,
      selectedId: articles.length > 0 ? articles[0].id : null,
      translationCache: {},
    }),

  setSelectedId: (id) => set({ selectedId: id }),

  setFilter: (key, value) =>
    set((state) => ({
      filters: {
        ...state.filters,
        [key]: value,
      },
    })),

  resetFilters: () => set({ filters: initialFilters }),

  setMark: (id, status) =>
    set((state) => ({
      marks: {
        ...state.marks,
        [id]: status,
      },
      hasUnsavedMarks: true,
    })),

  markArticle: (id, status, visibleArticles) =>
    set((state) => {
      const entry = buildHistoryEntry(state.marks, [id], status);
      if (!entry) return state;

      // Move to the next visible article after marking (single-article
      // action only, not bulk).
      let nextSelectedId = state.selectedId;
      if (visibleArticles && visibleArticles.length > 0) {
        const currentIndex = visibleArticles.findIndex((a) => a.id === id);
        if (currentIndex !== -1 && currentIndex < visibleArticles.length - 1) {
          nextSelectedId = visibleArticles[currentIndex + 1].id;
        }
      }

      return {
        marks: { ...state.marks, [id]: status },
        undoStack: pushUndo(state.undoStack, entry),
        hasUnsavedMarks: true,
        selectedId: nextSelectedId,
      };
    }),

  markArticlesBulk: (ids, status) =>
    set((state) => {
      const entry = buildHistoryEntry(state.marks, ids, status);
      if (!entry) return state;

      const newMarks = { ...state.marks };
      for (const change of entry.changes) {
        newMarks[change.articleId] = status;
      }

      return {
        marks: newMarks,
        undoStack: pushUndo(state.undoStack, entry),
        hasUnsavedMarks: true,
      };
    }),

  undo: () =>
    set((state) => {
      if (state.undoStack.length === 0) return state;

      const newUndoStack = [...state.undoStack];
      const lastEntry = newUndoStack.pop()!;

      const newMarks = { ...state.marks };
      for (const change of lastEntry.changes) {
        newMarks[change.articleId] = change.previousStatus;
      }

      // Focus the first affected article: for a single mark that is the
      // undone article itself; for a batch it gives some orientation.
      const focusId = lastEntry.changes[0]?.articleId ?? state.selectedId;

      return {
        marks: newMarks,
        undoStack: newUndoStack,
        hasUnsavedMarks: true,
        selectedId: focusId,
      };
    }),

  navigateArticle: (direction, visibleArticles) =>
    set((state) => {
      if (!visibleArticles || visibleArticles.length === 0) return state;

      const currentIndex = visibleArticles.findIndex((a) => a.id === state.selectedId);
      if (currentIndex === -1) {
        return { selectedId: visibleArticles[0].id };
      }

      if (direction === 'prev' && currentIndex > 0) {
        return { selectedId: visibleArticles[currentIndex - 1].id };
      }

      if (direction === 'next' && currentIndex < visibleArticles.length - 1) {
        return { selectedId: visibleArticles[currentIndex + 1].id };
      }

      return state;
    }),

  setHasUnsavedMarks: (val) => set({ hasUnsavedMarks: val }),

  setTranslation: (articleId, field, text) =>
    set((state) => ({
      translationCache: {
        ...state.translationCache,
        [articleId]: { ...state.translationCache[articleId], [field]: text },
      } as Record<string, ArticleTranslation>,
    })),

  clearTranslations: () => set({ translationCache: {} }),

  clearAll: () =>
    set({
      articles: [],
      sourceFileName: null,
      marks: {},
      undoStack: [],
      hasUnsavedMarks: false,
      filters: initialFilters,
      selectedId: null,
      translationCache: {},
    }),
}));

/**
 * Single source of truth for "how many articles are marked" — used by
 * Header and App so both stay in sync. As a Zustand selector, components
 * using it only re-render when the resulting count changes.
 */
export const selectMarkedCount = (state: ArticleStore): number =>
  Object.values(state.marks).filter(Boolean).length;
