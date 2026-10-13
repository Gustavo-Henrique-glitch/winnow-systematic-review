import { create } from 'zustand';
import type { Article } from '../types/article';

export type ArticleStatus = 'include' | 'exclude' | 'maybe' | null;

export type Filters = {
  query: string; // expressão booleana
  scope: 'all' | 'title' | 'abstract' | 'keywords';
  yearFrom: number | null;
  yearTo: number | null;
  excludeTerms: string[];
};

/**
 * Note: there's no `previousSelectedId` field here. An earlier version
 * captured it, but every real call site marks the article that's
 * currently selected (markArticle(selectedId, ...) or
 * markArticle(article.id, ...) where article === the selected one), so
 * it was always identical to `articleId` and never actually restored a
 * different selection on undo — dead weight (see AUDIT_REPORT.md,
 * finding M4). undo() intentionally focuses `articleId` itself (the
 * article whose status just got reverted) rather than "wherever the
 * selection was before marking", which reads better for triage: you
 * see what you just undid. If a future bulk-mark action (Fase M2) ever
 * marks articles other than the selected one, this type needs a batch
 * shape anyway, not just this field back.
 */
export interface HistoryEntry {
  articleId: string;
  previousStatus: ArticleStatus;
  newStatus: ArticleStatus;
}

export type ArticleStore = {
  // Dados
  articles: Article[];
  sourceFileName: string | null;

  // Marcações (map por id para lookup O(1))
  marks: Record<string, ArticleStatus>;

  // Histórico para desfaço (mínimo 50 níveis)
  undoStack: HistoryEntry[];

  // Controle de alterações não exportadas (Fase 9)
  hasUnsavedMarks: boolean;

  // Filtros
  filters: Filters;

  // Seleção
  selectedId: string | null;

  // Actions
  setArticles: (articles: Article[], sourceFileName: string) => void;
  setSelectedId: (id: string | null) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  resetFilters: () => void;
  setMark: (id: string, status: ArticleStatus) => void;
  markArticle: (id: string, status: ArticleStatus, visibleArticles?: Article[]) => void;
  undo: () => void;
  navigateArticle: (direction: 'prev' | 'next', visibleArticles: Article[]) => void;
  setHasUnsavedMarks: (val: boolean) => void;
  clearAll: () => void;
};

const initialFilters: Filters = {
  query: '',
  scope: 'all',
  yearFrom: null,
  yearTo: null,
  excludeTerms: [],
};

const MAX_UNDO_LEVELS = 50;

export const useArticleStore = create<ArticleStore>((set) => ({
  articles: [],
  sourceFileName: null,
  marks: {},
  undoStack: [],
  hasUnsavedMarks: false,
  filters: initialFilters,
  selectedId: null,

  setArticles: (articles, sourceFileName) =>
    set({
      articles,
      sourceFileName,
      marks: {},
      undoStack: [],
      hasUnsavedMarks: false,
      selectedId: articles.length > 0 ? articles[0].id : null,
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
      const prevStatus = state.marks[id] ?? null;

      // Se o status for o mesmo, não precisa alterar
      if (prevStatus === status) {
        return state;
      }

      const historyEntry: HistoryEntry = {
        articleId: id,
        previousStatus: prevStatus,
        newStatus: status,
      };

      const newUndoStack = [...state.undoStack, historyEntry];
      if (newUndoStack.length > MAX_UNDO_LEVELS) {
        newUndoStack.shift();
      }

      // Calcula próximo artigo na lista visível
      let nextSelectedId = state.selectedId;
      if (visibleArticles && visibleArticles.length > 0) {
        const currentIndex = visibleArticles.findIndex((a) => a.id === id);
        if (currentIndex !== -1 && currentIndex < visibleArticles.length - 1) {
          nextSelectedId = visibleArticles[currentIndex + 1].id;
        }
      }

      return {
        marks: {
          ...state.marks,
          [id]: status,
        },
        undoStack: newUndoStack,
        hasUnsavedMarks: true,
        selectedId: nextSelectedId,
      };
    }),

  undo: () =>
    set((state) => {
      if (state.undoStack.length === 0) return state;

      const newUndoStack = [...state.undoStack];
      const lastEntry = newUndoStack.pop()!;

      return {
        marks: {
          ...state.marks,
          [lastEntry.articleId]: lastEntry.previousStatus,
        },
        undoStack: newUndoStack,
        hasUnsavedMarks: true,
        selectedId: lastEntry.articleId,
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

  clearAll: () =>
    set({
      articles: [],
      sourceFileName: null,
      marks: {},
      undoStack: [],
      hasUnsavedMarks: false,
      filters: initialFilters,
      selectedId: null,
    }),
}));

/**
 * Single source of truth for "how many articles are marked" — used by
 * both Header (export button / counters) and App (unsaved-work guard
 * on exit/import) so the two can't drift out of sync (see
 * AUDIT_REPORT.md, finding M6). As a Zustand selector, components using
 * it only re-render when the resulting count actually changes, not on
 * every individual mark toggle.
 */
export const selectMarkedCount = (state: ArticleStore): number =>
  Object.values(state.marks).filter(Boolean).length;
