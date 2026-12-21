import { useEffect, useRef, useState } from 'react';
import { Languages, ExternalLink, Info } from 'lucide-react';
import { useArticleStore } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { useArticleTranslation } from '../hooks/useArticleTranslation';
import { detectLanguageCode } from '../parsers/languageDetector';
import { canTranslateOffline } from '../services/translator';
import { languageName, useI18n } from '../i18n';
import type { Article } from '../types/article';

type AbstractViewMode = 'original' | 'translated' | 'sideBySide';

const MARK_ACTIONS = [
  {
    status: 'include',
    labelKey: 'list.include',
    letter: 'I',
    dotClassName: 'bg-include',
    activeClassName: 'border-include bg-include/5 text-include',
  },
  {
    status: 'exclude',
    labelKey: 'list.exclude',
    letter: 'E',
    dotClassName: 'bg-exclude',
    activeClassName: 'border-exclude bg-exclude/5 text-exclude',
  },
  {
    status: 'maybe',
    labelKey: 'list.maybe',
    letter: 'T',
    dotClassName: 'bg-maybe',
    activeClassName: 'border-maybe bg-maybe/5 text-maybe',
  },
] as const;

export default function ArticleDetail() {
  const { t, language } = useI18n();
  const selectedId = useArticleStore((s) => s.selectedId);
  const marks = useArticleStore((s) => s.marks);
  const markArticle = useArticleStore((s) => s.markArticle);
  const { visibleArticles } = useFilteredArticlesContext();

  const {
    downloadProgress,
    titleState,
    abstractState,
    useFallback,
    translateField,
    getTranslatedText,
    openExternalFallback,
  } = useArticleTranslation(language);

  const [abstractViewMode, setAbstractViewMode] = useState<AbstractViewMode>('original');
  const [titleTranslated, setTitleTranslated] = useState(false);

  const leftColumnRef = useRef<HTMLDivElement>(null);
  const rightColumnRef = useRef<HTMLDivElement>(null);
  // Which side's next scroll event to ignore — set right before mirroring a
  // scroll position, since the mirror itself fires a scroll event.
  const ignoreNextScrollFrom = useRef<'left' | 'right' | null>(null);

  const article = visibleArticles.find((item) => item.id === selectedId);
  const currentStatus = article ? marks[article.id] || null : null;
  const sourceLanguage = article ? detectLanguageCode(article) : null;
  const isSameLanguage = Boolean(sourceLanguage && sourceLanguage === language);

  useEffect(() => {
    setAbstractViewMode('original');
    setTitleTranslated(false);
  }, [selectedId, language]);

  const handleOpenDoi = (event: React.MouseEvent, doi: string) => {
    event.preventDefault();
    const url = doi.startsWith('http') ? doi : `https://doi.org/${doi}`;
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleMark = (status: 'include' | 'exclude' | 'maybe') => {
    if (!article) return;
    markArticle(article.id, status, visibleArticles);
  };

  const handleUnmark = () => {
    if (!article) return;
    markArticle(article.id, null, visibleArticles);
  };

  const handleAbstractViewModeChange = (mode: AbstractViewMode, current: Article) => {
    setAbstractViewMode(mode);
    if (mode !== 'original') {
      void translateField(current, 'abstract');
    }
  };

  const handleToggleTitleTranslation = (current: Article) => {
    const next = !titleTranslated;
    setTitleTranslated(next);
    if (next) {
      void translateField(current, 'title');
    }
  };

  const handleScroll = (source: 'left' | 'right') => () => {
    if (ignoreNextScrollFrom.current === source) {
      ignoreNextScrollFrom.current = null;
      return;
    }
    const from = source === 'left' ? leftColumnRef.current : rightColumnRef.current;
    const to = source === 'left' ? rightColumnRef.current : leftColumnRef.current;
    if (!from || !to) return;
    ignoreNextScrollFrom.current = source === 'left' ? 'right' : 'left';
    to.scrollTop = from.scrollTop;
  };

  if (!article) {
    return (
      <main className="flex min-w-0 flex-1 flex-col items-center justify-center bg-surface p-8 text-center">
        <p className="font-serif text-[22px] font-medium text-ink">{t('detail.noSelection')}</p>
        <p className="mt-2 max-w-[40ch] text-[13.5px] leading-relaxed text-muted">
          {t('detail.noSelectionHelp')}
        </p>
      </main>
    );
  }

  const translatedTitle = getTranslatedText(article.id, 'title');
  const translatedAbstract = getTranslatedText(article.id, 'abstract');
  const showingTranslatedTitle = titleTranslated && Boolean(translatedTitle);
  const offlineAvailable = Boolean(sourceLanguage && canTranslateOffline(sourceLanguage, language));

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-surface">
      <div className="flex flex-wrap select-none items-center justify-between gap-3 border-b border-line px-7 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {MARK_ACTIONS.map(({ status, labelKey, letter, dotClassName, activeClassName }) => (
            <button
              key={status}
              type="button"
              onClick={() => handleMark(status)}
              title={t('detail.shortcut', { key: letter })}
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors ${
                currentStatus === status
                  ? activeClassName
                  : 'border-line bg-surface text-ink hover:bg-paper'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${dotClassName}`} />
              <span>{t(labelKey)}</span>
              <span className="rounded border border-current/20 px-1 font-mono text-[10.5px] font-normal opacity-60">
                {letter}
              </span>
            </button>
          ))}

          {currentStatus !== null && (
            <button
              type="button"
              onClick={handleUnmark}
              className="h-9 cursor-pointer rounded-lg px-2.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-paper hover:text-ink"
            >
              {t('detail.unmark')}
            </button>
          )}
        </div>

        {sourceLanguage && (
          <span
            title={t('detail.detectedLanguage', { language: languageName(sourceLanguage) })}
            className="rounded-full border border-line bg-paper px-3 py-1 text-[11.5px] font-medium text-ink-soft"
          >
            {languageName(sourceLanguage)}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-7 py-7">
        <div className="mx-auto flex max-w-[760px] select-text flex-col gap-6">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 font-serif text-[28px] font-medium leading-[1.22] tracking-tight text-ink">
              {showingTranslatedTitle ? translatedTitle : article.title || t('list.untitled')}
            </h2>
            {article.title && !isSameLanguage && (
              <button
                type="button"
                onClick={() => handleToggleTitleTranslation(article)}
                disabled={titleState.status === 'loading'}
                aria-pressed={showingTranslatedTitle}
                aria-label={showingTranslatedTitle ? t('detail.showOriginalTitle') : t('detail.translateTitle')}
                title={showingTranslatedTitle ? t('detail.showOriginalTitle') : t('detail.translateTitle')}
                className={`mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  showingTranslatedTitle
                    ? 'border-accent bg-accent text-white'
                    : 'border-line text-ink-soft hover:bg-paper'
                }`}
              >
                <Languages className="h-4 w-4" />
              </button>
            )}
          </div>
          {titleState.status === 'loading' && titleTranslated && (
            <p className="-mt-3 text-[12px] text-muted">{t('detail.translating')}</p>
          )}
          {titleState.status === 'error' && titleTranslated && (
            <p className="-mt-3 text-[12px] text-exclude">{t('detail.translationFailed')}</p>
          )}

          <div className="flex flex-col gap-2 border-y border-line py-4 text-[13px] text-ink-soft">
            {article.authors.length > 0 && (
              <div>
                <span className="font-semibold text-ink">{t('detail.authors')}: </span>
                <span>{article.authors.join('; ')}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {article.year !== null && (
                <div>
                  <span className="font-semibold text-ink">{t('detail.year')}: </span>
                  <span>{article.year}</span>
                </div>
              )}

              {article.journal && (
                <div>
                  <span className="font-semibold text-ink">{t('detail.journal')}: </span>
                  <span>{article.journal}</span>
                </div>
              )}

              {article.doi && (
                <div>
                  <span className="font-semibold text-ink">{t('detail.doi')}: </span>
                  <button
                    type="button"
                    onClick={(event) => handleOpenDoi(event, article.doi)}
                    title={t('detail.openDoi')}
                    className="cursor-pointer text-accent underline underline-offset-2 hover:text-accent-strong"
                  >
                    {article.doi}
                  </button>
                </div>
              )}
            </div>
          </div>

          {article.keywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[12.5px] font-semibold text-ink-soft">{t('detail.keywords')}:</span>
              {article.keywords.map((keyword, index) => (
                <span
                  key={`${keyword}-${index}`}
                  className="rounded-md border border-line bg-paper px-2.5 py-1 text-[12px] text-ink-soft"
                >
                  {keyword}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex select-none flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-ink">{t('detail.abstract')}</h3>

              {article.abstract && !isSameLanguage && (
                <div className="inline-flex overflow-hidden rounded-lg border border-line text-[12px]">
                  {(
                    [
                      ['original', 'detail.original'],
                      ['translated', 'detail.translated'],
                      ['sideBySide', 'detail.sideBySide'],
                    ] as [AbstractViewMode, 'detail.original' | 'detail.translated' | 'detail.sideBySide'][]
                  ).map(([mode, labelKey], index) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleAbstractViewModeChange(mode, article)}
                      aria-pressed={abstractViewMode === mode}
                      className={`cursor-pointer px-3 py-1.5 font-medium transition-colors ${
                        index > 0 ? 'border-l border-line' : ''
                      } ${
                        abstractViewMode === mode
                          ? 'bg-accent text-white'
                          : 'bg-surface text-ink hover:bg-paper'
                      }`}
                    >
                      {t(labelKey)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!article.abstract ? (
              <p className="text-[14px] italic text-muted">{t('detail.noAbstract')}</p>
            ) : isSameLanguage ? (
              <>
                <p className="flex items-center gap-2 text-[12px] text-muted">
                  <Info className="h-3.5 w-3.5 shrink-0" />
                  {t('detail.sameLanguage', { language: languageName(language) })}
                </p>
                <p className="whitespace-pre-line text-[15px] leading-[1.7] text-ink">
                  {article.abstract}
                </p>
              </>
            ) : abstractViewMode === 'original' ? (
              <p className="whitespace-pre-line text-[15px] leading-[1.7] text-ink">{article.abstract}</p>
            ) : (
              <>
                <TranslationStatusBlock
                  status={abstractState.status}
                  downloadProgress={downloadProgress}
                  useFallback={useFallback}
                  onRetry={() => void translateField(article, 'abstract')}
                  onOpenFallback={() => openExternalFallback(article.abstract, sourceLanguage)}
                >
                  {abstractViewMode === 'translated' ? (
                    <p className="whitespace-pre-line text-[15px] leading-[1.7] text-ink">
                      {translatedAbstract}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div
                        ref={leftColumnRef}
                        onScroll={handleScroll('left')}
                        className="max-h-[340px] overflow-y-auto pr-2"
                      >
                        <p className="mb-1.5 text-[11.5px] font-semibold text-muted">
                          {t('detail.original')}
                        </p>
                        <p className="whitespace-pre-line text-[14.5px] leading-[1.65] text-ink">
                          {article.abstract}
                        </p>
                      </div>
                      <div
                        ref={rightColumnRef}
                        onScroll={handleScroll('right')}
                        className="max-h-[340px] overflow-y-auto border-l border-line pl-4"
                      >
                        <p className="mb-1.5 text-[11.5px] font-semibold text-muted">
                          {t('detail.translated')}
                        </p>
                        <p className="whitespace-pre-line text-[14.5px] leading-[1.65] text-ink">
                          {translatedAbstract}
                        </p>
                      </div>
                    </div>
                  )}
                </TranslationStatusBlock>
                {abstractState.status === 'ready' && !offlineAvailable && (
                  <p className="flex items-center gap-2 text-[12px] text-muted">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    {t('detail.onlineNote')}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="hidden shrink-0 select-none items-center justify-between gap-4 border-t border-line bg-paper px-7 py-2.5 text-[11.5px] text-muted md:flex">
        <span>{t('detail.shortcuts')}</span>
        <span>{languageName(language)}</span>
      </footer>
    </main>
  );
}

interface TranslationStatusBlockProps {
  status: 'idle' | 'loading' | 'ready' | 'error';
  downloadProgress: { current: number; total: number } | null;
  useFallback: boolean;
  onRetry: () => void;
  onOpenFallback: () => void;
  children: React.ReactNode;
}

/**
 * Wraps translated content with loading/error states: a progress indicator,
 * a retry button, and after repeated offline failures the external fallback.
 */
function TranslationStatusBlock({
  status,
  downloadProgress,
  useFallback,
  onRetry,
  onOpenFallback,
  children,
}: TranslationStatusBlockProps) {
  const { t } = useI18n();

  if (status === 'loading') {
    const hasModelProgress = downloadProgress && downloadProgress.total > 1;
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center" role="status" aria-live="polite">
        <div className="h-1.5 w-full max-w-[280px] overflow-hidden rounded-full bg-line">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{
              width: hasModelProgress
                ? `${Math.min(100, (downloadProgress!.current / downloadProgress!.total) * 100)}%`
                : '30%',
            }}
          />
        </div>
        <p className="text-[12px] text-muted">
          {hasModelProgress ? t('detail.downloadingModel') : t('detail.translating')}
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-exclude/40 bg-exclude/5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12.5px] font-semibold text-exclude">{t('detail.translationFailed')}</span>
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer text-[12.5px] font-medium text-ink underline underline-offset-2 hover:opacity-70"
          >
            {t('common.retry')}
          </button>
        </div>
        {useFallback && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenFallback}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[12px] font-medium text-ink transition-colors hover:bg-paper"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t('detail.openInBrowser')}
            </button>
            <p className="mt-1.5 text-[11.5px] leading-snug text-muted">{t('detail.fallbackNote')}</p>
          </div>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
