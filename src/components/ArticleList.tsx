import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useArticleStore, type ArticleStatus } from '../store/useArticleStore';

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
  const { articles, marks, selectedId, setSelectedId } = useArticleStore();
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: articles.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 84,
    overscan: 5,
  });

  if (articles.length === 0) {
    return (
      <section className="w-[400px] shrink-0 border-r border-neutral-200 bg-white p-6 flex flex-col items-center justify-center text-center text-neutral-400">
        <p className="text-sm">Nenhum artigo carregado.</p>
        <p className="text-xs mt-1 text-neutral-400">
          Importe um arquivo .ris para começar a triagem.
        </p>
      </section>
    );
  }

  return (
    <section
      ref={parentRef}
      className="w-[400px] shrink-0 border-r border-neutral-200 bg-white overflow-y-auto h-full"
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const article = articles[virtualRow.index];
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
              className={`p-3 cursor-pointer border-b border-neutral-100 transition-colors duration-150 ${
                isSelected
                  ? 'bg-[#EEEEEE] border-l-2 border-l-[#171717]'
                  : 'hover:bg-[#F5F5F5] border-l-2 border-l-transparent'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${getStatusDotColor(status)}`}
                  title={status || 'Não marcado'}
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium text-neutral-900 line-clamp-2 leading-snug">
                    {article.title || '(Sem título)'}
                  </h4>
                  <div className="flex items-center gap-2 mt-1 text-xs text-[#525252]">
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
  );
}
