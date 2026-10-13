import { create } from 'zustand';
import type { Article } from '../types/article';
import type { StudyType } from '../parsers/studyTypeDetector';

export type ArticleStatus = 'include' | 'exclude' | 'maybe' | null;

/** Fase M3 — "status de marcação" advanced filter: which mark statuses are visible. */
export type StatusFilter = {
  include: boolean;
  exclude: boolean;
  maybe: boolean;
  unmarked: boolean;
};

export type Filters = {
  query: string; // expressão booleana
  scope: 'all' | 'title' | 'abstract' | 'keywords';
  yearFrom: number | null;
  yearTo: number | null;
  excludeTerms: string[];

  // Fase M3 — filtros avançados (todos em AND com os acima; cada um
  // fica inativo em seu valor "vazio"/default, exceto statusFilter que
  // já nasce com tudo visível).
  studyTypes: StudyType[];
  participantsMin: number | null;
  participantsMax: number | null;
  requiredTerms: string[];
  requiredTermsField: 'title' | 'abstract' | 'keywords';
  statusFilter: StatusFilter;
  language: 'all' | 'en' | 'pt' | 'other';
  sortBy: 'original' | 'title-asc' | 'title-desc' | 'year-asc' | 'year-desc';
};

/** Fase M4 — cached EN→PT translation for one article's title/abstract. */
export type ArticleTranslation = {
  title?: string;
  abstract?: string;
};

/**
 * One undo step. `changes` holds every article whose mark actually
 * changed as part of this step — a single-article action (keyboard
 * shortcut, detail panel button) produces a one-element array; a bulk
 * action (Fase M2 — "Incluir visíveis", "Desmarcar TODOS", etc.)
 * produces one entry per affected article, but they all live in the
 * same HistoryEntry so a single undo() call reverts the whole batch
 * atomically, not article-by-article.
 *
 * Note: there's no `previousSelectedId` field here. An earlier version
 * captured it, but every single-article call site marks the article
 * that's currently selected, so it was always identical to the
 * article's own id and never actually restored a different selection
 * on undo — dead weight (see AUDIT_REPORT.md, finding M4). undo()
 * intentionally focuses the first changed article instead of "wherever
 * the selection was before marking", which reads better for triage:
 * you see what you just undid.
 */
export interface HistoryEntry {
  changes: { articleId: string; previousStatus: ArticleStatus }[];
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

  // Fase M4 — traduções em cache por artigo (limpo ao importar novo arquivo)
  translationCache: Record<string, ArticleTranslation>;

  // Actions
  setArticles: (articles: Article[], sourceFileName: string) => void;
  setSelectedId: (id: string | null) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  resetFilters: () => void;
  setMark: (id: string, status: ArticleStatus) => void;
  markArticle: (id: string, status: ArticleStatus, visibleArticles?: Article[]) => void;
  /** Fase M2 — mark many articles at once as a single undoable step. */
  markArticlesBulk: (ids: string[], status: ArticleStatus) => void;
  undo: () => void;
  navigateArticle: (direction: 'prev' | 'next', visibleArticles: Article[]) => void;
  setHasUnsavedMarks: (val: boolean) => void;
  setTranslation: (articleId: string, field: 'title' | 'abstract', text: string) => void;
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

      // Calcula próximo artigo na lista visível (avança após marcar —
      // só faz sentido para uma ação de artigo único, não em massa).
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

      // Foca o primeiro artigo afetado — para uma ação de artigo único
      // é o próprio artigo desfeito; para um lote, dá alguma orientação
      // em vez de deixar a seleção em um artigo arbitrário.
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
      },
    })),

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
 * both Header (export button / counters) and App (unsaved-work guard
 * on exit/import) so the two can't drift out of sync (see
 * AUDIT_REPORT.md, finding M6). As a Zustand selector, components using
 * it only re-render when the resulting count actually changes, not on
 * every individual mark toggle.
 */
export const selectMarkedCount = (state: ArticleStore): number =>
  Object.values(state.marks).filter(Boolean).length;
