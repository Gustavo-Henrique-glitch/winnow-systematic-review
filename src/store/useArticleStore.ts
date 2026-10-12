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

export type ArticleStore = {
  // Dados
  articles: Article[];
  sourceFileName: string | null;

  // Marcações (map por id para lookup O(1))
  marks: Record<string, ArticleStatus>;

  // Filtros
  filters: Filters;

  // Seleção
  selectedId: string | null;

  // Actions (setters básicos da Fase 2)
  setArticles: (articles: Article[], sourceFileName: string) => void;
  setSelectedId: (id: string | null) => void;
  setFilter: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  resetFilters: () => void;
  setMark: (id: string, status: ArticleStatus) => void;
  clearAll: () => void;
};

const initialFilters: Filters = {
  query: '',
  scope: 'all',
  yearFrom: null,
  yearTo: null,
  excludeTerms: [],
};

export const useArticleStore = create<ArticleStore>((set) => ({
  articles: [],
  sourceFileName: null,
  marks: {},
  filters: initialFilters,
  selectedId: null,

  setArticles: (articles, sourceFileName) =>
    set({
      articles,
      sourceFileName,
      marks: {},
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
    })),

  clearAll: () =>
    set({
      articles: [],
      sourceFileName: null,
      marks: {},
      filters: initialFilters,
      selectedId: null,
    }),
}));
