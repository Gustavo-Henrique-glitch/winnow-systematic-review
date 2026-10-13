import { useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useArticleStore, type ArticleStatus } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import BulkActionsBar from './BulkActionsBar';

function getStatusDotColor(status: ArticleStatus) {
  switch (status) {
    case 'include':
      return 'bg-[#16A34A]';
    case 'exclude':
      return 'bg-[#DC2626]';
    case 'maybe':
      return 'bg-[#CA8A04]';
    default:
      return 'bg-[#D4D4D4]';
  }
}

export default function ArticleList() {
  const marks = useArticleStore((s) => s.marks);
  const selectedId = useArticleStore((s) => s.selectedId);
  const setSelectedId = useArticleStore((s) => s.setSelectedId);
  const { visibleArticles, filters } = useFilteredArticlesContext();
  const parentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (visibleArticles.length > 0) {
      const isSelectedVisible = visibleArticles.some((a) => a.id === selectedId);
      if (!isSelectedVisible) {
        setSelectedId(visibleArticles[0].id);
      }
    }
  }, [visibleArticles, selectedId, setSelectedId]);

  const virtualizer = useVirtualizer({
    count: visibleArticles.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 84,
    overscan: 5,
  });

  // `filters` is replaced with a new object on every filter action (query,
  // year range, exclude terms), so this intentionally fires on each change
  // and scrolls the list back to the top — selecting a different article
  // does not touch `filters` and therefore does not trigger a reset.
  useEffect(() => {
    virtualizer.scrollToOffset(0);
  }, [filters, virtualizer]);

  if (visibleArticles.length === 0) {
    return (
      <div className="w-[400px] shrink-0 border-r border-[#E5E5E5] bg-white h-full flex flex-col select-none">
        <BulkActionsBar />
        <div className="flex-1 min-h-0 p-8 flex flex-col items-center justify-center text-center text-[#A3A3A3]">
          <p className="text-[14px] font-medium text-[#525252]">Nenhum artigo encontrado</p>
          <p className="text-[12px] mt-1 text-[#A3A3A3]">
            Ajuste os filtros ou importe novos artigos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[400px] shrink-0 border-r border-[#E5E5E5] bg-white h-full flex flex-col select-none">
      <BulkActionsBar />
      <section ref={parentRef} className="flex-1 min-h-0 overflow-y-auto">
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const article = visibleArticles[virtualRow.index];
            const isSelected = article.id === selectedId;
            const status = marks[article.id] || null;

            return (
              <div
                key={article.id}
                onClick={() => setSelectedId(article.id)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className={`p-3.5 cursor-pointer border-b border-[#E5E5E5] transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[#EEEEEE] border-l-2 border-l-[#171717]'
                    : 'hover:bg-[#F5F5F5] border-l-2 border-l-transparent'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {/* Status Dot: 8px, únicas cores do app */}
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${getStatusDotColor(status)}`}
                    title={status ? `Marcado: ${status}` : 'Não marcado'}
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-[14px] font-medium text-[#171717] line-clamp-2 leading-snug">
                      {article.title || '(Sem título)'}
                    </h4>
                    <div className="flex items-center gap-2 mt-1.5 text-[13px] text-[#525252]">
                      <span>{article.year ?? 'S/D'}</span>
                      {article.journal && (
                        <>
                          <span>•</span>
                          <span className="truncate max-w-[240px]">{article.journal}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
