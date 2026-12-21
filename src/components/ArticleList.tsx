import { useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FileText, SearchX, Upload } from 'lucide-react';
import { useArticleStore, type ArticleStatus } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { useI18n, type MessageKey } from '../i18n';
import { useImportFile } from '../hooks/useImportFile';
import BulkActionsBar from './BulkActionsBar';

function getStatusDotColor(status: ArticleStatus) {
  switch (status) {
    case 'include':
      return 'bg-include';
    case 'exclude':
      return 'bg-exclude';
    case 'maybe':
      return 'bg-maybe';
    default:
      return 'bg-mark-none';
  }
}

function statusTooltipKey(status: ArticleStatus): MessageKey {
  switch (status) {
    case 'include':
      return 'list.statusInclude';
    case 'exclude':
      return 'list.statusExclude';
    case 'maybe':
      return 'list.statusMaybe';
    default:
      return 'list.statusUnmarked';
  }
}

export default function ArticleList() {
  const { t } = useI18n();
  const triggerImport = useImportFile();
  const articles = useArticleStore((s) => s.articles);
  const marks = useArticleStore((s) => s.marks);
  const selectedId = useArticleStore((s) => s.selectedId);
  const setSelectedId = useArticleStore((s) => s.setSelectedId);
  const resetFilters = useArticleStore((s) => s.resetFilters);
  const { visibleArticles, filters } = useFilteredArticlesContext();
  const parentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (visibleArticles.length > 0) {
      const isSelectedVisible = visibleArticles.some((article) => article.id === selectedId);
      if (!isSelectedVisible) {
        setSelectedId(visibleArticles[0].id);
      }
    }
  }, [visibleArticles, selectedId, setSelectedId]);

  const virtualizer = useVirtualizer({
    count: visibleArticles.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 98,
    overscan: 5,
  });

  // `filters` is replaced with a new object on every filter action, so this
  // scrolls the list back to the top on each change.
  useEffect(() => {
    virtualizer.scrollToOffset(0);
  }, [filters, virtualizer]);

  // Keep the selected article visible when marking or moving with arrows.
  useEffect(() => {
    if (!selectedId) return;
    const index = visibleArticles.findIndex((article) => article.id === selectedId);
    if (index === -1) return;
    virtualizer.scrollToIndex(index, { align: 'auto' });
  }, [selectedId, visibleArticles, virtualizer]);

  if (articles.length === 0) {
    return (
      <div className="flex h-full w-[420px] shrink-0 select-none flex-col border-r border-line bg-surface">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <FileText className="h-5 w-5" />
          </span>
          <p className="font-serif text-[19px] font-medium text-ink">{t('list.noArticles')}</p>
          <p className="max-w-[30ch] text-[13px] leading-relaxed text-muted">{t('list.noArticlesHelp')}</p>
          <button
            type="button"
            onClick={() => void triggerImport()}
            className="mt-2 flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-accent-strong"
          >
            <Upload className="h-4 w-4" />
            {t('list.importCta')}
          </button>
        </div>
      </div>
    );
  }

  if (visibleArticles.length === 0) {
    return (
      <div className="flex h-full w-[420px] shrink-0 select-none flex-col border-r border-line bg-surface">
        <BulkActionsBar />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-muted">
            <SearchX className="h-5 w-5" />
          </span>
          <p className="font-serif text-[19px] font-medium text-ink">{t('list.noResults')}</p>
          <p className="max-w-[30ch] text-[13px] leading-relaxed text-muted">{t('list.noResultsHelp')}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-4 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
          >
            {t('list.clearFilters')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-[420px] shrink-0 select-none flex-col border-r border-line bg-surface">
      <BulkActionsBar />
      <section ref={parentRef} className="min-h-0 flex-1 overflow-y-auto">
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
            const firstAuthor = article.authors[0];

            return (
              <div
                key={article.id}
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                onClick={() => setSelectedId(article.id)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className={`cursor-pointer border-b border-line/70 px-4 py-3.5 transition-colors duration-150 border-l-[3px] ${
                  isSelected
                    ? 'border-l-accent bg-accent-soft/70'
                    : 'border-l-transparent hover:bg-paper'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${getStatusDotColor(status)}`}
                    title={t(statusTooltipKey(status))}
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="line-clamp-2 text-[14px] font-medium leading-snug text-ink">
                      {article.title || t('list.untitled')}
                    </h4>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted">
                      <span className="shrink-0">{article.year ?? t('list.unknownYear')}</span>
                      {firstAuthor && (
                        <>
                          <span className="text-faint">·</span>
                          <span className="truncate">
                            {firstAuthor}
                            {article.authors.length > 1 ? ` ${t('list.etAl')}` : ''}
                          </span>
                        </>
                      )}
                      {article.journal && (
                        <>
                          <span className="text-faint">·</span>
                          <span className="truncate">{article.journal}</span>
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
