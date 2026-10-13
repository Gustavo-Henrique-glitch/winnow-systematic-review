import { useEffect } from 'react';
import { useArticleStore } from '../store/useArticleStore';
import type { Article } from '../types/article';

export function useKeyboardShortcuts(visibleArticles: Article[]) {
  const selectedId = useArticleStore((s) => s.selectedId);
  const markArticle = useArticleStore((s) => s.markArticle);
  const undo = useArticleStore((s) => s.undo);
  const navigateArticle = useArticleStore((s) => s.navigateArticle);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      const isInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          (active as HTMLElement).isContentEditable);

      // Ctrl+Z / Cmd+Z para desfazer
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (!isInput) {
          e.preventDefault();
          undo();
        }
        return;
      }

      // Se o foco estiver em campo de entrada, não processa atalhos de marcação/navegação
      if (isInput) return;

      if (!selectedId) return;

      const key = e.key.toLowerCase();

      if (key === 'i') {
        e.preventDefault();
        markArticle(selectedId, 'include', visibleArticles);
      } else if (key === 'e') {
        e.preventDefault();
        markArticle(selectedId, 'exclude', visibleArticles);
      } else if (key === 't') {
        e.preventDefault();
        markArticle(selectedId, 'maybe', visibleArticles);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        navigateArticle('prev', visibleArticles);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        navigateArticle('next', visibleArticles);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, visibleArticles, markArticle, undo, navigateArticle]);
}
