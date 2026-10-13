import { useArticleStore } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';

export default function ArticleDetail() {
  const articles = useArticleStore((s) => s.articles);
  const selectedId = useArticleStore((s) => s.selectedId);
  const marks = useArticleStore((s) => s.marks);
  const markArticle = useArticleStore((s) => s.markArticle);
  const { visibleArticles } = useFilteredArticlesContext();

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

      {/* Título: 20px, font-weight 600 */}
      <div>
        <h2 className="text-[20px] font-semibold text-[#171717] leading-snug">
          {article.title || '(Sem título)'}
        </h2>
      </div>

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

      {/* Resumo: 14px, line-height 1.6 */}
      <div className="flex flex-col gap-2.5">
        <h3 className="text-[14px] font-semibold text-[#171717]">Resumo</h3>
        {article.abstract ? (
          <p className="text-[14px] leading-[1.6] text-[#171717] whitespace-pre-line text-justify">
            {article.abstract}
          </p>
        ) : (
          <p className="text-[14px] italic text-[#A3A3A3]">
            Nenhum abstract disponível para este artigo.
          </p>
        )}
      </div>
    </main>
  );
}
