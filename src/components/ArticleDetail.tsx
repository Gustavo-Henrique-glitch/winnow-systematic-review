import { useArticleStore } from '../store/useArticleStore';
import { useFilteredArticles } from '../hooks/useFilteredArticles';

export default function ArticleDetail() {
  const { articles, selectedId, marks, markArticle } = useArticleStore();
  const { visibleArticles } = useFilteredArticles();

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

  if (!article) {
    return (
      <main className="flex-1 min-w-0 bg-white p-8 flex flex-col items-center justify-center text-center text-[#A3A3A3] overflow-y-auto">
        <p className="text-base font-medium text-[#525252]">
          Nenhum artigo selecionado
        </p>
        <p className="text-xs mt-1 text-[#A3A3A3]">
          Selecione um artigo na lista para visualizar todos os detalhes.
        </p>
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 bg-white p-8 overflow-y-auto flex flex-col gap-6 select-text">
      {/* Action Bar / Marking Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5] select-none">
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleMark('include')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-[6px] border transition-colors flex items-center gap-2 cursor-pointer ${
              currentStatus === 'include'
                ? 'bg-green-50 border-[#16A34A] text-[#16A34A]'
                : 'border-[#E5E5E5] text-[#171717] hover:border-[#16A34A] hover:text-[#16A34A]'
            }`}
            title="Atalho: I"
          >
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            Incluir <span className="text-[10px] text-neutral-400 font-normal">[I]</span>
          </button>

          <button
            onClick={() => handleMark('exclude')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-[6px] border transition-colors flex items-center gap-2 cursor-pointer ${
              currentStatus === 'exclude'
                ? 'bg-red-50 border-[#DC2626] text-[#DC2626]'
                : 'border-[#E5E5E5] text-[#171717] hover:border-[#DC2626] hover:text-[#DC2626]'
            }`}
            title="Atalho: E"
          >
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
            Excluir <span className="text-[10px] text-neutral-400 font-normal">[E]</span>
          </button>

          <button
            onClick={() => handleMark('maybe')}
            className={`px-4 py-2.5 text-xs font-semibold rounded-[6px] border transition-colors flex items-center gap-2 cursor-pointer ${
              currentStatus === 'maybe'
                ? 'bg-amber-50 border-[#CA8A04] text-[#CA8A04]'
                : 'border-[#E5E5E5] text-[#171717] hover:border-[#CA8A04] hover:text-[#CA8A04]'
            }`}
            title="Atalho: T"
          >
            <span className="w-2 h-2 rounded-full bg-[#CA8A04]" />
            Talvez <span className="text-[10px] text-neutral-400 font-normal">[T]</span>
          </button>
        </div>

        {currentStatus !== null && (
          <button
            onClick={handleUnmark}
            className="px-3 py-2 text-xs font-medium text-[#525252] hover:text-[#171717] border border-transparent hover:border-[#E5E5E5] rounded-[6px] transition-colors cursor-pointer"
          >
            Desmarcar
          </button>
        )}
      </div>

      {/* Title */}
      <div>
        <h2 className="text-xl font-semibold text-[#171717] leading-snug">
          {article.title || '(Sem título)'}
        </h2>
      </div>

      {/* Metadata */}
      <div className="flex flex-col gap-2 text-[13px] text-[#525252] border-y border-[#E5E5E5] py-3">
        {article.authors.length > 0 && (
          <div>
            <span className="font-medium text-[#171717]">Autores: </span>
            <span>{article.authors.join('; ')}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
                className="text-[#171717] underline underline-offset-2 hover:text-black cursor-pointer"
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
        <div className="flex flex-wrap gap-1.5 items-center">
          <span className="text-xs font-medium text-[#525252] mr-1">
            Palavras-chave:
          </span>
          {article.keywords.map((kw, i) => (
            <span
              key={`${kw}-${i}`}
              className="text-xs px-2.5 py-1 rounded-[6px] bg-[#FAFAFA] text-[#171717] border border-[#E5E5E5]"
            >
              {kw}
            </span>
          ))}
        </div>
      )}

      {/* Abstract */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-[#171717]">Resumo</h3>
        {article.abstract ? (
          <p className="text-sm leading-[1.6] text-[#171717] whitespace-pre-line text-justify">
            {article.abstract}
          </p>
        ) : (
          <p className="text-sm italic text-[#A3A3A3]">
            Nenhum abstract disponível para este artigo.
          </p>
        )}
      </div>
    </main>
  );
}
