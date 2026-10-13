import { useState, useEffect, useMemo } from 'react';
import { useArticleStore, type Filters } from '../store/useArticleStore';
import { filterArticles } from '../utils/filterArticles';
import { parseBooleanQuery, type BooleanNode } from '../parsers/booleanParser';
import type { Article } from '../types/article';

/**
 * Computes the filtered/sorted article list for the current store state.
 * This is the expensive pass (boolean AST eval + field scans over every
 * article) — call it exactly once per render tree via
 * FilteredArticlesProvider/useFilteredArticlesContext rather than from
 * each consuming component, or it reruns once per caller on every
 * filter change (see AUDIT_REPORT.md, finding A4).
 */
export function useFilteredArticles(): {
  visibleArticles: Article[];
  booleanError: string | null;
  filters: Filters;
} {
  // Granular selectors: each subscribes only to its own slice — see
  // AUDIT_REPORT.md, finding A3. `marks` is a necessary dependency as
  // of Fase M3's "status de marcação" filter: whether an article is
  // visible can now depend on its mark (e.g. hiding Excluídos), so
  // this hook must recompute when marks change, unlike before.
  const articles = useArticleStore((s) => s.articles);
  const filters = useArticleStore((s) => s.filters);
  const marks = useArticleStore((s) => s.marks);
  const [debouncedQuery, setDebouncedQuery] = useState(filters.query);

  // Debounce de 250ms para a busca booleana
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(filters.query);
    }, 250);

    return () => clearTimeout(timer);
  }, [filters.query]);

  // Parse da query booleana
  const { ast, error: booleanError } = useMemo(() => {
    if (!debouncedQuery.trim()) {
      return { ast: null as BooleanNode | null, error: null };
    }
    const result = parseBooleanQuery(debouncedQuery);
    if (!result.isValid) {
      return { ast: null, error: result.error || 'Expressão booleana inválida' };
    }
    return { ast: result.ast ?? null, error: null };
  }, [debouncedQuery]);

  // Aplica todos os filtros
  const visibleArticles = useMemo(() => {
    // Se a query for inválida, mostra a lista inalterada pela query booleana
    return filterArticles(articles, filters, ast, marks);
  }, [articles, filters, ast, marks]);

  return {
    visibleArticles,
    booleanError,
    filters,
  };
}
