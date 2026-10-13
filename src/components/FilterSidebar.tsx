import { useState } from 'react';
import { RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { useArticleStore, type Filters, type StatusFilter } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { STUDY_TYPE_LABELS, type StudyType } from '../parsers/studyTypeDetector';

const STUDY_TYPE_OPTIONS = Object.entries(STUDY_TYPE_LABELS) as [StudyType, string][];

const STATUS_FILTER_OPTIONS: { key: keyof StatusFilter; label: string; dotClassName: string }[] = [
  { key: 'include', label: 'Incluídos', dotClassName: 'bg-[#16A34A]' },
  { key: 'exclude', label: 'Excluídos', dotClassName: 'bg-[#DC2626]' },
  { key: 'maybe', label: 'Talvez', dotClassName: 'bg-[#CA8A04]' },
  { key: 'unmarked', label: 'Não marcados', dotClassName: 'bg-[#D4D4D4]' },
];

export default function FilterSidebar() {
  const filters = useArticleStore((s) => s.filters);
  const setFilter = useArticleStore((s) => s.setFilter);
  const resetFilters = useArticleStore((s) => s.resetFilters);
  const { booleanError } = useFilteredArticlesContext();
  const [excludeInput, setExcludeInput] = useState('');
  const [requiredInput, setRequiredInput] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);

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

  const handleAddRequiredTerm = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = requiredInput.trim();
      if (trimmed && !filters.requiredTerms.includes(trimmed)) {
        setFilter('requiredTerms', [...filters.requiredTerms, trimmed]);
        setRequiredInput('');
      }
    }
  };

  const handleRemoveRequiredTerm = (termToRemove: string) => {
    setFilter(
      'requiredTerms',
      filters.requiredTerms.filter((t) => t !== termToRemove),
    );
  };

  const toggleStudyType = (type: StudyType) => {
    setFilter(
      'studyTypes',
      filters.studyTypes.includes(type)
        ? filters.studyTypes.filter((t) => t !== type)
        : [...filters.studyTypes, type],
    );
  };

  const toggleStatusFilter = (key: keyof StatusFilter) => {
    setFilter('statusFilter', { ...filters.statusFilter, [key]: !filters.statusFilter[key] });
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

        {/* Fase M3 — Filtros avançados (colapsável) */}
        <div className="border border-[#E5E5E5] rounded-[6px] bg-white">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            aria-expanded={advancedOpen}
            aria-controls="advanced-filters-panel"
            className="w-full flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold text-[#171717] cursor-pointer"
          >
            <span>Filtros avançados</span>
            {advancedOpen ? (
              <ChevronDown className="w-4 h-4 text-[#525252]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#525252]" />
            )}
          </button>

          {advancedOpen && (
            <div id="advanced-filters-panel" className="px-3 pb-3.5 pt-0.5 space-y-5 border-t border-[#E5E5E5]">
              {/* a) Tipo de estudo */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mt-3 mb-1.5">
                  Tipo de estudo
                </label>
                <div className="space-y-1">
                  {STUDY_TYPE_OPTIONS.map(([value, label]) => (
                    <label
                      key={value}
                      className="flex items-center gap-2 text-[12px] text-[#171717] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={filters.studyTypes.includes(value)}
                        onChange={() => toggleStudyType(value)}
                        className="accent-[#171717]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* b) N de participantes */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mb-1.5">
                  N de participantes
                </label>
                <p className="text-[11px] text-[#A3A3A3] mb-1.5 leading-snug">
                  Detectado por heurística no resumo. Sem N detectado, o artigo
                  passa normalmente.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    placeholder="Mínimo"
                    value={filters.participantsMin ?? ''}
                    onChange={(e) =>
                      setFilter(
                        'participantsMin',
                        e.target.value ? parseInt(e.target.value, 10) : null,
                      )
                    }
                    className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
                  />
                  <span className="text-[12px] text-[#A3A3A3]">—</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="Máximo"
                    value={filters.participantsMax ?? ''}
                    onChange={(e) =>
                      setFilter(
                        'participantsMax',
                        e.target.value ? parseInt(e.target.value, 10) : null,
                      )
                    }
                    className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
                  />
                </div>
              </div>

              {/* c) Termos obrigatórios (whitelist) */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mb-1.5">
                  Tem que conter um destes termos
                </label>
                <select
                  value={filters.requiredTermsField}
                  onChange={(e) =>
                    setFilter('requiredTermsField', e.target.value as Filters['requiredTermsField'])
                  }
                  className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] mb-1.5 focus:outline-none focus:border-[#171717]"
                >
                  <option value="title">No título</option>
                  <option value="abstract">No resumo (abstract)</option>
                  <option value="keywords">Nas palavras-chave</option>
                </select>
                <input
                  type="text"
                  value={requiredInput}
                  onChange={(e) => setRequiredInput(e.target.value)}
                  onKeyDown={handleAddRequiredTerm}
                  placeholder="Digite e pressione Enter..."
                  className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] placeholder-[#A3A3A3] focus:outline-none focus:border-[#171717]"
                />
                {filters.requiredTerms.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {filters.requiredTerms.map((term) => (
                      <span
                        key={term}
                        className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-[4px] bg-white border border-[#171717] text-[#171717]"
                      >
                        <span>{term}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRequiredTerm(term)}
                          className="hover:opacity-75 focus:outline-none cursor-pointer text-[12px] leading-none"
                          title={`Remover "${term}"`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* d) Status de marcação */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mb-1.5">
                  Status de marcação
                </label>
                <div className="space-y-1">
                  {STATUS_FILTER_OPTIONS.map(({ key, label, dotClassName }) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-[12px] text-[#171717] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={filters.statusFilter[key]}
                        onChange={() => toggleStatusFilter(key)}
                        className="accent-[#171717]"
                      />
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dotClassName}`} />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* e) Idioma do abstract */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mb-1.5">
                  Idioma do resumo
                </label>
                <select
                  value={filters.language}
                  onChange={(e) => setFilter('language', e.target.value as Filters['language'])}
                  className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] focus:outline-none focus:border-[#171717]"
                >
                  <option value="all">Todos</option>
                  <option value="en">Inglês</option>
                  <option value="pt">Português</option>
                  <option value="other">Outro</option>
                </select>
              </div>

              {/* f) Ordenação */}
              <div>
                <label className="block text-[12px] font-semibold text-[#171717] mb-1.5">
                  Ordenar por
                </label>
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilter('sortBy', e.target.value as Filters['sortBy'])}
                  className="w-full py-2 px-2.5 text-[12px] bg-white border border-[#E5E5E5] rounded-[6px] text-[#171717] focus:outline-none focus:border-[#171717]"
                >
                  <option value="original">Ordem original do arquivo</option>
                  <option value="title-asc">Título A-Z</option>
                  <option value="title-desc">Título Z-A</option>
                  <option value="year-asc">Ano crescente</option>
                  <option value="year-desc">Ano decrescente</option>
                </select>
              </div>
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
