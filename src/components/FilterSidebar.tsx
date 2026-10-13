import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useArticleStore, type Filters } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';

export default function FilterSidebar() {
  const filters = useArticleStore((s) => s.filters);
  const setFilter = useArticleStore((s) => s.setFilter);
  const resetFilters = useArticleStore((s) => s.resetFilters);
  const { booleanError } = useFilteredArticlesContext();
  const [excludeInput, setExcludeInput] = useState('');

  const handleAddExcludeTerm = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = excludeInput.trim();
      if (trimmed && !filters.excludeTerms.includes(trimmed)) {
        setFilter('excludeTerms', [...filters.excludeTerms, trimmed]);
        setExcludeInput('');
      }
    }
  };

  const handleRemoveExcludeTerm = (termToRemove: string) => {
    setFilter(
      'excludeTerms',
      filters.excludeTerms.filter((t) => t !== termToRemove),
    );
  };

  return (
    <aside className="w-[280px] shrink-0 border-r border-[#E5E5E5] bg-[#FAFAFA] p-5 flex flex-col justify-between overflow-y-auto select-none">
      <div className="space-y-[24px]">
        {/* 6c. Busca Booleana */}
        <div>
          <label className="block text-[13px] font-semibold text-[#171717] mb-1.5">
            Busca Booleana
          </label>
          <input
            type="text"
            value={filters.query}
            onChange={(e) => setFilter('query', e.target.value)}
            placeholder='Ex: "machine learning" AND relapse'
            className="w-full py-[10px] px-3 text-[13px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
          />
          {booleanError ? (
            <p className="text-[12px] text-[#DC2626] mt-1 leading-tight">
              {booleanError}
            </p>
          ) : (
            <p className="text-[12px] text-[#A3A3A3] mt-1 leading-tight">
              Use AND, OR, NOT, parênteses e aspas para frase exata. Ex:
              schizophrenia AND (wearable OR smartphone) NOT "case report"
            </p>
          )}

          <div className="mt-3">
            <label className="block text-[12px] font-medium text-[#525252] mb-1">
              Buscar em:
            </label>
            <select
              value={filters.scope}
              onChange={(e) =>
                setFilter('scope', e.target.value as Filters['scope'])
              }
              className="w-full py-2 px-2.5 text-[13px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] focus:outline-none focus:border-[#171717]"
            >
              <option value="all">Todos os campos</option>
              <option value="title">Título</option>
              <option value="abstract">Resumo (Abstract)</option>
              <option value="keywords">Palavras-chave</option>
            </select>
          </div>
        </div>

        {/* 6a. Filtro por Ano */}
        <div>
          <label className="block text-[13px] font-semibold text-[#171717] mb-1.5">
            Ano de Publicação
          </label>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <input
                type="number"
                placeholder="De"
                value={filters.yearFrom ?? ''}
                onChange={(e) =>
                  setFilter(
                    'yearFrom',
                    e.target.value ? parseInt(e.target.value, 10) : null,
                  )
                }
                className="w-full py-[10px] px-3 text-[13px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
              />
            </div>
            <span className="text-[13px] text-[#A3A3A3]">—</span>
            <div className="flex-1">
              <input
                type="number"
                placeholder="Até"
                value={filters.yearTo ?? ''}
                onChange={(e) =>
                  setFilter(
                    'yearTo',
                    e.target.value ? parseInt(e.target.value, 10) : null,
                  )
                }
                className="w-full py-[10px] px-3 text-[13px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
              />
            </div>
          </div>
        </div>

        {/* 6b. Filtro de Exclusão (tags negativas) */}
        <div>
          <label className="block text-[13px] font-semibold text-[#171717] mb-1">
            Termos de Exclusão
          </label>
          <p className="text-[12px] text-[#525252] mb-1.5 leading-snug">
            Exclui artigos com estas palavras (Enter adiciona)
          </p>
          <input
            type="text"
            value={excludeInput}
            onChange={(e) => setExcludeInput(e.target.value)}
            onKeyDown={handleAddExcludeTerm}
            placeholder="Digite e pressione Enter..."
            className="w-full py-[10px] px-3 text-[13px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
          />

          {filters.excludeTerms.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {filters.excludeTerms.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1.5 text-[12px] px-2.5 py-1 rounded-[4px] bg-white border border-[#DC2626] text-[#DC2626]"
                >
                  <span>{term}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveExcludeTerm(term)}
                    className="hover:opacity-75 focus:outline-none cursor-pointer text-[13px] leading-none"
                    title={`Remover "${term}"`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6d. Botão Limpar Filtros */}
      <div className="pt-4 border-t border-[#E5E5E5] mt-6">
        <button
          onClick={resetFilters}
          className="w-full py-[10px] px-[16px] text-[13px] font-medium text-[#171717] bg-transparent border border-[#E5E5E5] hover:bg-[#F5F5F5] rounded-[6px] transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-inherit" />
          <span>Limpar filtros</span>
        </button>
      </div>
    </aside>
  );
}
