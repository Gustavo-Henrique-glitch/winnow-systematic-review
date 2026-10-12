import { useState, useEffect, useMemo } from 'react';
import { useArticleStore } from '../store/useArticleStore';
import { filterArticles } from '../utils/filterArticles';
import { parseBooleanQuery, type BooleanNode } from '../parsers/booleanParser';
import type { Article } from '../types/article';

export function useFilteredArticles(): {
  visibleArticles: Article[];
  booleanError: string | null;
} {
  const { articles, filters } = useArticleStore();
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
    return filterArticles(articles, filters, ast);
  }, [articles, filters, ast]);

  return {
    visibleArticles,
    booleanError,
  };
}
