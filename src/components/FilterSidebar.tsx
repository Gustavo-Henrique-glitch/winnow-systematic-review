import { useId, useMemo, useState, type ReactNode } from 'react';
import { RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { useArticleStore, type Filters, type StatusFilter } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { STUDY_TYPES, type StudyType } from '../parsers/studyTypeDetector';
import { detectLanguageCode } from '../parsers/languageDetector';
import { languageName, useI18n, type MessageKey } from '../i18n';

const INPUT_CLASS =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-accent focus:outline-none';

const STATUS_FILTER_OPTIONS: { key: keyof StatusFilter; labelKey: MessageKey; dotClassName: string }[] = [
  { key: 'include', labelKey: 'header.included', dotClassName: 'bg-include' },
  { key: 'exclude', labelKey: 'header.excluded', dotClassName: 'bg-exclude' },
  { key: 'maybe', labelKey: 'header.maybe', dotClassName: 'bg-maybe' },
  { key: 'unmarked', labelKey: 'header.unmarked', dotClassName: 'bg-mark-none' },
];

interface TermsInputProps {
  label: string;
  helper?: string;
  placeholder: string;
  terms: string[];
  variant: 'exclude' | 'required';
  onAdd: (term: string) => void;
  onRemove: (term: string) => void;
  children?: ReactNode;
}

function TermsInput({
  label,
  helper,
  placeholder,
  terms,
  variant,
  onAdd,
  onRemove,
  children,
}: TermsInputProps) {
  const { t } = useI18n();
  const [input, setInput] = useState('');
  const inputId = useId();

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const trimmed = input.trim();
      if (trimmed && !terms.includes(trimmed)) {
        onAdd(trimmed);
        setInput('');
      }
    }
  };

  const chipClassName =
    variant === 'exclude'
      ? 'text-[12px] px-2.5 py-1 rounded-md bg-surface border border-exclude/60 text-exclude'
      : 'text-[12px] px-2.5 py-1 rounded-md bg-surface border border-line-strong text-ink-soft';

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-[13px] font-semibold text-ink">
        {label}
      </label>
      {helper && <p className="mb-1.5 text-[12px] leading-snug text-muted">{helper}</p>}
      {children}
      <input
        id={inputId}
        type="text"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={INPUT_CLASS}
      />
      {terms.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {terms.map((term) => (
            <span key={term} className={`inline-flex items-center gap-1.5 ${chipClassName}`}>
              <span>{term}</span>
              <button
                type="button"
                onClick={() => onRemove(term)}
                aria-label={`${t('common.remove')} ${term}`}
                className="cursor-pointer text-[13px] leading-none hover:opacity-70"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FilterSidebar() {
  const { t } = useI18n();
  const articles = useArticleStore((s) => s.articles);
  const marks = useArticleStore((s) => s.marks);
  const filters = useArticleStore((s) => s.filters);
  const setFilter = useArticleStore((s) => s.setFilter);
  const resetFilters = useArticleStore((s) => s.resetFilters);
  const { booleanError, visibleArticles } = useFilteredArticlesContext();
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const overview = useMemo(() => {
    let included = 0;
    let excluded = 0;
    let maybe = 0;
    for (const article of articles) {
      const status = marks[article.id];
      if (status === 'include') included++;
      else if (status === 'exclude') excluded++;
      else if (status === 'maybe') maybe++;
    }
    return {
      total: articles.length,
      included,
      excluded,
      maybe,
      unmarked: articles.length - (included + excluded + maybe),
      visible: visibleArticles.length,
    };
  }, [articles, marks, visibleArticles]);

  const languageOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      const code = detectLanguageCode(article);
      if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    if (filters.language !== 'all' && !counts.has(filters.language)) {
      counts.set(filters.language, 0);
    }
    return [...counts.entries()].sort((a, b) => languageName(a[0]).localeCompare(languageName(b[0])));
  }, [articles, filters.language]);

  const toggleStudyType = (type: StudyType) => {
    setFilter(
      'studyTypes',
      filters.studyTypes.includes(type)
        ? filters.studyTypes.filter((item) => item !== type)
        : [...filters.studyTypes, type],
    );
  };

  const toggleStatusFilter = (key: keyof StatusFilter) => {
    setFilter('statusFilter', { ...filters.statusFilter, [key]: !filters.statusFilter[key] });
  };

  return (
    <aside className="flex w-[300px] shrink-0 select-none flex-col overflow-y-auto border-r border-line bg-paper">
      <div className="flex flex-1 flex-col gap-6 p-5">
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-[12.5px] font-semibold text-ink-soft">{t('header.overview')}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">{t('header.total', { count: overview.total })}</dt>
              <dd className="font-semibold text-ink">{overview.total}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">{t('header.visible', { count: overview.visible })}</dt>
              <dd className="font-semibold text-ink">{overview.visible}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full bg-include" />
                {t('header.included')}
              </dt>
              <dd className="font-semibold text-ink">{overview.included}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full bg-exclude" />
                {t('header.excluded')}
              </dt>
              <dd className="font-semibold text-ink">{overview.excluded}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full bg-maybe" />
                {t('header.maybe')}
              </dt>
              <dd className="font-semibold text-ink">{overview.maybe}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full bg-mark-none" />
                {t('header.unmarked')}
              </dt>
              <dd className="font-semibold text-ink">{overview.unmarked}</dd>
            </div>
          </dl>
        </section>

        <div>
          <label htmlFor="filter-search" className="mb-1.5 block text-[13px] font-semibold text-ink">
            {t('filter.search')}
          </label>
          <input
            id="filter-search"
            type="text"
            value={filters.query}
            onChange={(event) => setFilter('query', event.target.value)}
            placeholder={t('filter.searchPlaceholder')}
            className={INPUT_CLASS}
          />
          {booleanError ? (
            <p className="mt-1.5 text-[12px] leading-tight text-exclude" role="alert">
              {t(booleanError as MessageKey)}
            </p>
          ) : (
            <p className="mt-1.5 text-[12px] leading-snug text-muted">{t('filter.searchHelp')}</p>
          )}

          <div className="mt-3">
            <label htmlFor="filter-scope" className="mb-1 block text-[12px] font-medium text-ink-soft">
              {t('filter.searchIn')}
            </label>
            <select
              id="filter-scope"
              value={filters.scope}
              onChange={(event) => setFilter('scope', event.target.value as Filters['scope'])}
              className={INPUT_CLASS}
            >
              <option value="all">{t('filter.scopeAll')}</option>
              <option value="title">{t('filter.scopeTitle')}</option>
              <option value="abstract">{t('filter.scopeAbstract')}</option>
              <option value="keywords">{t('filter.scopeKeywords')}</option>
            </select>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-ink">{t('filter.year')}</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              aria-label={t('filter.from')}
              placeholder={t('filter.from')}
              value={filters.yearFrom ?? ''}
              onChange={(event) =>
                setFilter('yearFrom', event.target.value ? parseInt(event.target.value, 10) : null)
              }
              className={INPUT_CLASS}
            />
            <span className="text-[13px] text-faint">–</span>
            <input
              type="number"
              aria-label={t('filter.to')}
              placeholder={t('filter.to')}
              value={filters.yearTo ?? ''}
              onChange={(event) =>
                setFilter('yearTo', event.target.value ? parseInt(event.target.value, 10) : null)
              }
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <TermsInput
          label={t('filter.excludeTerms')}
          helper={t('filter.excludeHelp')}
          placeholder={t('filter.termPlaceholder')}
          terms={filters.excludeTerms}
          variant="exclude"
          onAdd={(term) => setFilter('excludeTerms', [...filters.excludeTerms, term])}
          onRemove={(term) =>
            setFilter('excludeTerms', filters.excludeTerms.filter((item) => item !== term))
          }
        />

        <div className="rounded-xl border border-line bg-surface">
          <button
            type="button"
            onClick={() => setAdvancedOpen((value) => !value)}
            aria-expanded={advancedOpen}
            aria-controls="advanced-filters-panel"
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-3 text-[13px] font-semibold text-ink"
          >
            <span>{t('filter.advanced')}</span>
            {advancedOpen ? (
              <ChevronDown className="h-4 w-4 text-muted" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted" />
            )}
          </button>

          {advancedOpen && (
            <div id="advanced-filters-panel" className="flex flex-col gap-5 border-t border-line px-3.5 pb-4 pt-4">
              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-ink">
                  {t('filter.studyType')}
                </span>
                <div className="flex flex-col gap-1.5">
                  {STUDY_TYPES.map((value) => (
                    <label key={value} className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={filters.studyTypes.includes(value)}
                        onChange={() => toggleStudyType(value)}
                        className="accent-accent"
                      />
                      <span>{t(`studyType.${value}` as MessageKey)}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-ink">
                  {t('filter.participants')}
                </span>
                <p className="mb-1.5 text-[11.5px] leading-snug text-muted">
                  {t('filter.participantsHelp')}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    aria-label={t('filter.min')}
                    placeholder={t('filter.min')}
                    value={filters.participantsMin ?? ''}
                    onChange={(event) =>
                      setFilter('participantsMin', event.target.value ? parseInt(event.target.value, 10) : null)
                    }
                    className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <span className="text-[12px] text-faint">–</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={t('filter.max')}
                    placeholder={t('filter.max')}
                    value={filters.participantsMax ?? ''}
                    onChange={(event) =>
                      setFilter('participantsMax', event.target.value ? parseInt(event.target.value, 10) : null)
                    }
                    className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <TermsInput
                label={t('filter.requiredTerms')}
                placeholder={t('filter.termPlaceholder')}
                terms={filters.requiredTerms}
                variant="required"
                onAdd={(term) => setFilter('requiredTerms', [...filters.requiredTerms, term])}
                onRemove={(term) =>
                  setFilter('requiredTerms', filters.requiredTerms.filter((item) => item !== term))
                }
              >
                <select
                  aria-label={t('filter.requiredTerms')}
                  value={filters.requiredTermsField}
                  onChange={(event) =>
                    setFilter('requiredTermsField', event.target.value as Filters['requiredTermsField'])
                  }
                  className="mb-1.5 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink focus:border-accent focus:outline-none"
                >
                  <option value="title">{t('filter.inTitle')}</option>
                  <option value="abstract">{t('filter.inAbstract')}</option>
                  <option value="keywords">{t('filter.inKeywords')}</option>
                </select>
              </TermsInput>

              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-ink">
                  {t('filter.markStatus')}
                </span>
                <div className="flex flex-col gap-1.5">
                  {STATUS_FILTER_OPTIONS.map(({ key, labelKey, dotClassName }) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={filters.statusFilter[key]}
                        onChange={() => toggleStatusFilter(key)}
                        className="accent-accent"
                      />
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotClassName}`} />
                      <span>{t(labelKey)}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="filter-language" className="mb-1.5 block text-[12px] font-semibold text-ink">
                  {t('filter.language')}
                </label>
                <select
                  id="filter-language"
                  value={filters.language}
                  onChange={(event) => setFilter('language', event.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink focus:border-accent focus:outline-none"
                >
                  <option value="all">{t('filter.allLanguages')}</option>
                  {languageOptions.map(([code]) => (
                    <option key={code} value={code}>
                      {languageName(code)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="filter-sort" className="mb-1.5 block text-[12px] font-semibold text-ink">
                  {t('filter.sortBy')}
                </label>
                <select
                  id="filter-sort"
                  value={filters.sortBy}
                  onChange={(event) => setFilter('sortBy', event.target.value as Filters['sortBy'])}
                  className="w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[12px] text-ink focus:border-accent focus:outline-none"
                >
                  <option value="original">{t('sort.original')}</option>
                  <option value="title-asc">{t('sort.titleAsc')}</option>
                  <option value="title-desc">{t('sort.titleDesc')}</option>
                  <option value="year-asc">{t('sort.yearAsc')}</option>
                  <option value="year-desc">{t('sort.yearDesc')}</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-surface text-[13px] font-medium text-ink transition-colors hover:bg-canvas"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{t('filter.reset')}</span>
        </button>
      </div>
    </aside>
  );
}
