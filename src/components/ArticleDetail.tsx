import { useRef, useState } from 'react';
import { Languages, ExternalLink } from 'lucide-react';
import { useArticleStore } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { useArticleTranslation } from '../hooks/useArticleTranslation';
import type { Article } from '../types/article';

type AbstractViewMode = 'original' | 'translated' | 'sideBySide';

const ABSTRACT_VIEW_MODE_LABELS: Record<AbstractViewMode, string> = {
  original: 'Original',
  translated: 'Traduzido',
  sideBySide: 'Lado a lado',
};

export default function ArticleDetail() {
  const articles = useArticleStore((s) => s.articles);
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
  } = useArticleTranslation();

  const [abstractViewMode, setAbstractViewMode] = useState<AbstractViewMode>('original');
  const [titleTranslated, setTitleTranslated] = useState(false);

  const leftColumnRef = useRef<HTMLDivElement>(null);
  const rightColumnRef = useRef<HTMLDivElement>(null);
  // Which side's *next* scroll event to ignore — set right before we
  // programmatically mirror a scroll position, since that mirroring
  // itself fires a 'scroll' event on the other column that we must not
  // re-propagate back (infinite ping-pong otherwise).
  const ignoreNextScrollFrom = useRef<'left' | 'right' | null>(null);

  const article = articles.find((a) => a.id === selectedId);
  const currentStatus = article ? marks[article.id] || null : null;

  const handleOpenDoi = (e: React.MouseEvent, doi: string) => {
    e.preventDefault();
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
      translateField(current, 'abstract');
    }
  };

  const handleToggleTitleTranslation = (current: Article) => {
    const next = !titleTranslated;
    setTitleTranslated(next);
    if (next) {
      translateField(current, 'title');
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
      <main className="flex-1 min-w-0 bg-white p-[32px] flex flex-col items-center justify-center text-center text-[#A3A3A3] overflow-y-auto">
        <p className="text-[14px] font-medium text-[#525252]">
          Nenhum artigo selecionado
        </p>
        <p className="text-[12px] mt-1 text-[#A3A3A3]">
          Selecione um artigo na lista para visualizar todos os detalhes.
        </p>
      </main>
    );
  }

  const translatedTitle = getTranslatedText(article.id, 'title');
  const translatedAbstract = getTranslatedText(article.id, 'abstract');
  const showingTranslatedTitle = titleTranslated && Boolean(translatedTitle);

  return (
    <main className="flex-1 min-w-0 bg-white p-[32px] overflow-y-auto flex flex-col gap-6 select-text">
      {/* Barra de Ações com Botões Padronizados */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E5E5E5] select-none">
        <div className="flex items-center gap-2.5">
          {/* Incluir: #16A34A */}
          <button
            onClick={() => handleMark('include')}
            className={`py-[10px] px-[16px] text-[13px] font-medium rounded-[6px] border transition-colors duration-150 flex items-center gap-2 cursor-pointer ${
              currentStatus === 'include'
                ? 'border-[#16A34A] text-[#16A34A] bg-[#FAFAFA]'
                : 'border-[#E5E5E5] text-[#171717] bg-transparent hover:bg-[#F5F5F5]'
            }`}
            title="Atalho de teclado: I"
          >
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            <span>Incluir</span>
            <span className="text-[11px] text-[#A3A3A3] font-normal">I</span>
          </button>

          {/* Excluir: #DC2626 */}
          <button
            onClick={() => handleMark('exclude')}
            className={`py-[10px] px-[16px] text-[13px] font-medium rounded-[6px] border transition-colors duration-150 flex items-center gap-2 cursor-pointer ${
              currentStatus === 'exclude'
                ? 'border-[#DC2626] text-[#DC2626] bg-[#FAFAFA]'
                : 'border-[#E5E5E5] text-[#171717] bg-transparent hover:bg-[#F5F5F5]'
            }`}
            title="Atalho de teclado: E"
          >
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            <span>Excluir</span>
            <span className="text-[11px] text-[#A3A3A3] font-normal">E</span>
          </button>

          {/* Talvez: #CA8A04 */}
          <button
            onClick={() => handleMark('maybe')}
            className={`py-[10px] px-[16px] text-[13px] font-medium rounded-[6px] border transition-colors duration-150 flex items-center gap-2 cursor-pointer ${
              currentStatus === 'maybe'
                ? 'border-[#CA8A04] text-[#CA8A04] bg-[#FAFAFA]'
                : 'border-[#E5E5E5] text-[#171717] bg-transparent hover:bg-[#F5F5F5]'
            }`}
            title="Atalho de teclado: T"
          >
            <span className="w-2 h-2 rounded-full bg-[#CA8A04]" />
            <span>Talvez</span>
            <span className="text-[11px] text-[#A3A3A3] font-normal">T</span>
          </button>
        </div>

        {currentStatus !== null && (
          <button
            onClick={handleUnmark}
            className="py-[8px] px-[12px] text-[12px] font-medium text-[#525252] hover:text-[#171717] border border-[#E5E5E5] hover:bg-[#F5F5F5] rounded-[6px] transition-colors duration-150 cursor-pointer"
          >
            Desmarcar
          </button>
        )}
      </div>

      {/* Título: 20px, font-weight 600, com toggle de tradução pequeno ao lado (Fase M4) */}
      <div className="flex items-start gap-2.5">
        <h2 className="text-[20px] font-semibold text-[#171717] leading-snug flex-1">
          {showingTranslatedTitle ? translatedTitle : article.title || '(Sem título)'}
        </h2>
        {article.title && (
          <button
            onClick={() => handleToggleTitleTranslation(article)}
            disabled={titleState.status === 'loading'}
            aria-pressed={showingTranslatedTitle}
            title={showingTranslatedTitle ? 'Mostrar título original' : 'Traduzir título (EN→PT)'}
            className={`mt-1 shrink-0 w-7 h-7 flex items-center justify-center rounded-[6px] border transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              showingTranslatedTitle
                ? 'border-[#171717] bg-[#171717] text-white'
                : 'border-[#E5E5E5] text-[#525252] hover:bg-[#F5F5F5]'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {titleState.status === 'error' && titleTranslated && (
        <p className="text-[12px] text-[#DC2626] -mt-4">{titleState.error}</p>
      )}

      {/* Metadados: 13px, color texto secundário #525252 */}
      <div className="flex flex-col gap-2 text-[13px] text-[#525252] border-y border-[#E5E5E5] py-4">
        {article.authors.length > 0 && (
          <div>
            <span className="font-medium text-[#171717]">Autores: </span>
            <span>{article.authors.join('; ')}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {article.year !== null && (
            <div>
              <span className="font-medium text-[#171717]">Ano: </span>
              <span>{article.year}</span>
            </div>
          )}

          {article.journal && (
            <div>
              <span className="font-medium text-[#171717]">Periódico: </span>
              <span>{article.journal}</span>
            </div>
          )}

          {article.doi && (
            <div>
              <span className="font-medium text-[#171717]">DOI: </span>
              <button
                onClick={(e) => handleOpenDoi(e, article.doi)}
                className="text-[#171717] underline underline-offset-2 hover:opacity-75 cursor-pointer"
                title="Abrir no navegador padrão"
              >
                {article.doi}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Keywords */}
      {article.keywords.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-[13px] font-medium text-[#525252] mr-1">
            Palavras-chave:
          </span>
          {article.keywords.map((kw, i) => (
            <span
              key={`${kw}-${i}`}
              className="text-[12px] px-2.5 py-1 rounded-[6px] bg-[#FAFAFA] text-[#171717] border border-[#E5E5E5]"
            >
              {kw}
            </span>
          ))}
        </div>
      )}

      {/* Resumo: 14px, line-height 1.6, com toggle Original/Traduzido/Lado a lado (Fase M4) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-[14px] font-semibold text-[#171717]">Resumo</h3>

          {article.abstract && (
            <div className="inline-flex rounded-[6px] border border-[#E5E5E5] overflow-hidden text-[12px] select-none">
              {(Object.keys(ABSTRACT_VIEW_MODE_LABELS) as AbstractViewMode[]).map((mode, i) => (
                <button
                  key={mode}
                  onClick={() => handleAbstractViewModeChange(mode, article)}
                  aria-pressed={abstractViewMode === mode}
                  className={`px-3 py-1.5 font-medium transition-colors duration-150 cursor-pointer ${
                    i > 0 ? 'border-l border-[#E5E5E5]' : ''
                  } ${
                    abstractViewMode === mode
                      ? 'bg-[#171717] text-white'
                      : 'bg-white text-[#171717] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {ABSTRACT_VIEW_MODE_LABELS[mode]}
                </button>
              ))}
            </div>
          )}
        </div>

        {!article.abstract ? (
          <p className="text-[14px] italic text-[#A3A3A3]">
            Nenhum abstract disponível para este artigo.
          </p>
        ) : abstractViewMode === 'original' ? (
          <p className="text-[14px] leading-[1.6] text-[#171717] whitespace-pre-line text-justify">
            {article.abstract}
          </p>
        ) : (
          <TranslationStatusBlock
            status={abstractState.status}
            error={abstractState.error}
            downloadProgress={downloadProgress}
            useFallback={useFallback}
            onRetry={() => translateField(article, 'abstract')}
            onOpenFallback={() => openExternalFallback(article.abstract)}
          >
            {abstractViewMode === 'translated' ? (
              <p className="text-[14px] leading-[1.6] text-[#171717] whitespace-pre-line text-justify">
                {translatedAbstract}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div
                  ref={leftColumnRef}
                  onScroll={handleScroll('left')}
                  className="text-[14px] leading-[1.6] text-[#171717] whitespace-pre-line text-justify max-h-[320px] overflow-y-auto pr-2"
                >
                  <p className="text-[11px] font-medium text-[#A3A3A3] mb-1.5 uppercase tracking-wide">
                    Original
                  </p>
                  {article.abstract}
                </div>
                <div
                  ref={rightColumnRef}
                  onScroll={handleScroll('right')}
                  className="text-[14px] leading-[1.6] text-[#171717] whitespace-pre-line text-justify max-h-[320px] overflow-y-auto pl-2 border-l border-[#E5E5E5]"
                >
                  <p className="text-[11px] font-medium text-[#A3A3A3] mb-1.5 uppercase tracking-wide">
                    Traduzido
                  </p>
                  {translatedAbstract}
                </div>
              </div>
            )}
          </TranslationStatusBlock>
        )}
      </div>
    </main>
  );
}

interface TranslationStatusBlockProps {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  downloadProgress: { current: number; total: number } | null;
  useFallback: boolean;
  onRetry: () => void;
  onOpenFallback: () => void;
  children: React.ReactNode;
}

/**
 * Wraps the translated-abstract content with the loading/error chrome
 * from the Fase M4 spec: a progress indicator while the model
 * downloads/translates, and a graceful error state (original stays
 * reachable via the "Original" segment — this block only ever replaces
 * the "Traduzido"/"Lado a lado" content, never the article itself) with
 * a manual retry and, after repeated failures, the external fallback.
 */
function TranslationStatusBlock({
  status,
  error,
  downloadProgress,
  useFallback,
  onRetry,
  onOpenFallback,
  children,
}: TranslationStatusBlockProps) {
  if (status === 'loading') {
    const hasModelProgress = downloadProgress && downloadProgress.total > 1;
    return (
      <div className="flex flex-col gap-2 py-6 items-center text-center" role="status" aria-live="polite">
        <div className="w-full max-w-[280px] h-1.5 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#171717] transition-[width] duration-200"
            style={{
              width: hasModelProgress
                ? `${Math.min(100, (downloadProgress!.current / downloadProgress!.total) * 100)}%`
                : '30%',
            }}
          />
        </div>
        <p className="text-[12px] text-[#525252]">
          {hasModelProgress ? 'Baixando modelo de tradução (≈17MB)...' : 'Traduzindo...'}
        </p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col gap-2 py-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12px] px-2 py-0.5 rounded-[4px] bg-[#FAFAFA] border border-[#DC2626] text-[#DC2626] font-medium">
            Falha ao traduzir
          </span>
          <button
            onClick={onRetry}
            className="text-[12px] font-medium text-[#171717] underline underline-offset-2 hover:opacity-75 cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
        {error && <p className="text-[12px] text-[#525252]">{error}</p>}
        {useFallback && (
          <div className="pt-1">
            <button
              onClick={onOpenFallback}
              className="inline-flex items-center gap-1.5 py-[8px] px-[12px] text-[12px] font-medium text-[#171717] border border-[#E5E5E5] hover:bg-[#F5F5F5] rounded-[6px] transition-colors duration-150 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir tradução no navegador
            </button>
            <p className="text-[11px] text-[#A3A3A3] mt-1.5 leading-snug">
              O tradutor offline falhou repetidas vezes. Este botão abre a
              tradução no Google Translate pelo navegador — exige internet e
              pode truncar resumos muito longos.
            </p>
          </div>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
