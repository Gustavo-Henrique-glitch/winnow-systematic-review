import { useArticleStore } from '../store/useArticleStore';

export default function ArticleDetail() {
  const { articles, selectedId } = useArticleStore();
  const article = articles.find((a) => a.id === selectedId);

  const handleOpenDoi = (e: React.MouseEvent, doi: string) => {
    e.preventDefault();
    const url = doi.startsWith('http') ? doi : `https://doi.org/${doi}`;
    if (window.electronAPI?.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  if (!article) {
    return (
      <main className="flex-1 min-w-0 bg-white p-8 flex flex-col items-center justify-center text-center text-neutral-400 overflow-y-auto">
        <p className="text-base font-medium text-neutral-600">
          Nenhum artigo selecionado
        </p>
        <p className="text-xs mt-1 text-neutral-400">
          Selecione um artigo na lista para visualizar todos os detalhes.
        </p>
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 bg-white p-8 overflow-y-auto flex flex-col gap-6">
      {/* Title */}
      <div>
        <h2 className="text-xl font-semibold text-[#171717] leading-snug">
          {article.title || '(Sem título)'}
        </h2>
      </div>

      {/* Metadata */}
      <div className="flex flex-col gap-2 text-[13px] text-[#525252] border-y border-neutral-100 py-3">
        {article.authors.length > 0 && (
          <div>
            <span className="font-medium text-neutral-700">Autores: </span>
            <span>{article.authors.join('; ')}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {article.year !== null && (
            <div>
              <span className="font-medium text-neutral-700">Ano: </span>
              <span>{article.year}</span>
            </div>
          )}

          {article.journal && (
            <div>
              <span className="font-medium text-neutral-700">Periódico: </span>
              <span>{article.journal}</span>
            </div>
          )}

          {article.doi && (
            <div>
              <span className="font-medium text-neutral-700">DOI: </span>
              <button
                onClick={(e) => handleOpenDoi(e, article.doi)}
                className="text-neutral-900 underline underline-offset-2 hover:text-black cursor-pointer"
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
          <span className="text-xs font-medium text-neutral-600 mr-1">
            Palavras-chave:
          </span>
          {article.keywords.map((kw, i) => (
            <span
              key={`${kw}-${i}`}
              className="text-xs px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200"
            >
              {kw}
            </span>
          ))}
        </div>
      )}

      {/* Abstract */}
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-neutral-800">Resumo</h3>
        {article.abstract ? (
          <p className="text-sm leading-relaxed text-[#171717] whitespace-pre-line text-justify">
            {article.abstract}
          </p>
        ) : (
          <p className="text-sm italic text-neutral-400">
            Nenhum abstract disponível para este artigo.
          </p>
        )}
      </div>
    </main>
  );
}
