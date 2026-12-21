import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react';
import { useArticleStore, type Filters } from '../store/useArticleStore';
import { filterArticles } from '../utils/filterArticles';
import { parseBooleanQuery, type BooleanNode } from '../parsers/booleanParser';
import type { Article } from '../types/article';

interface FilteredArticlesContextValue {
  visibleArticles: Article[];
  /** Translation key of the boolean query error, or null. */
  booleanError: string | null;
  filters: Filters;
}

const FilteredArticlesContext = createContext<FilteredArticlesContextValue | null>(null);

/**
 * Computes the filtered article list once and shares it through context.
 * Mounted once in App so every consumer reads the same result instead of
 * re-running filterArticles independently on each filter change.
 */
export function FilteredArticlesProvider({ children }: { children: ReactNode }) {
  const articles = useArticleStore((s) => s.articles);
  const filters = useArticleStore((s) => s.filters);
  const marks = useArticleStore((s) => s.marks);
  const [debouncedQuery, setDebouncedQuery] = useState(filters.query);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(filters.query);
    }, 250);

    return () => clearTimeout(timer);
  }, [filters.query]);

  const { ast, error: booleanError } = useMemo(() => {
    if (!debouncedQuery.trim()) {
      return { ast: null as BooleanNode | null, error: null };
    }
    const result = parseBooleanQuery(debouncedQuery);
    if (!result.isValid) {
      return { ast: null, error: result.error || 'error.invalidQuery' };
    }
    return { ast: result.ast ?? null, error: null };
  }, [debouncedQuery]);

  // If the query is invalid, the boolean filter is ignored and only the
  // other filters apply; the error is shown in the sidebar.
  const visibleArticles = useMemo(
    () => filterArticles(articles, filters, ast, marks),
    [articles, filters, ast, marks],
  );

  const value = useMemo(
    () => ({ visibleArticles, booleanError, filters }),
    [visibleArticles, booleanError, filters],
  );

  return <FilteredArticlesContext.Provider value={value}>{children}</FilteredArticlesContext.Provider>;
}

export function useFilteredArticlesContext(): FilteredArticlesContextValue {
  const ctx = useContext(FilteredArticlesContext);
  if (!ctx) {
    throw new Error('useFilteredArticlesContext must be used within a FilteredArticlesProvider');
  }
  return ctx;
}
