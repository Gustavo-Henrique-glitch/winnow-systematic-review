import { createContext, useContext, type ReactNode } from 'react';
import { useFilteredArticles } from '../hooks/useFilteredArticles';
import type { Article } from '../types/article';
import type { Filters } from '../store/useArticleStore';

interface FilteredArticlesContextValue {
  visibleArticles: Article[];
  booleanError: string | null;
  filters: Filters;
}

const FilteredArticlesContext = createContext<FilteredArticlesContextValue | null>(null);

/**
 * Computes the filtered article list once per render tree and shares it
 * via context. Mount this once near the root (see App.tsx) — every
 * consumer reads the same computed value instead of each one re-running
 * filterArticles independently (see AUDIT_REPORT.md, finding A4).
 */
export function FilteredArticlesProvider({ children }: { children: ReactNode }) {
  const value = useFilteredArticles();
  return <FilteredArticlesContext.Provider value={value}>{children}</FilteredArticlesContext.Provider>;
}

export function useFilteredArticlesContext(): FilteredArticlesContextValue {
  const ctx = useContext(FilteredArticlesContext);
  if (!ctx) {
    throw new Error('useFilteredArticlesContext must be used within a FilteredArticlesProvider');
  }
  return ctx;
}
