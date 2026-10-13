import { useMemo, useState } from 'react';
import { useArticleStore, selectMarkedCount, type ArticleStatus } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import ConfirmModal from './ConfirmModal';

function statusLabel(status: ArticleStatus): string {
  switch (status) {
    case 'include':
      return 'Incluir';
    case 'exclude':
      return 'Excluir';
    case 'maybe':
      return 'Talvez';
    case null:
      return 'Desmarcar';
  }
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

type PendingAction =
  | { kind: 'visible'; status: ArticleStatus; count: number }
  | { kind: 'clearAllStep1' }
  | { kind: 'clearAllStep2'; count: number }
  | null;

interface BulkButtonProps {
  label: string;
  dotClassName: string;
  disabled: boolean;
  ariaLabel: string;
  onClick: () => void;
}

function BulkButton({ label, dotClassName, disabled, ariaLabel, onClick }: BulkButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      title={ariaLabel}
      className="flex items-center gap-1.5 py-[6px] px-[10px] text-[12px] font-medium rounded-[6px] border border-[#E5E5E5] bg-white text-[#171717] hover:bg-[#F5F5F5] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white transition-colors duration-150 cursor-pointer"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClassName}`} />
      <span>{label}</span>
    </button>
  );
}

/**
 * Bulk mark actions for the currently filtered ("visible") article
 * list, plus a filter-independent "Desmarcar TODOS" escape hatch — see
 * AUDIT_REPORT.md Fase M2. All actions funnel through
 * markArticlesBulk() so each one is a single undoable step (Ctrl+Z
 * reverts the whole batch, not article-by-article).
 */
export default function BulkActionsBar() {
  const marks = useArticleStore((s) => s.marks);
  const articles = useArticleStore((s) => s.articles);
  const markArticlesBulk = useArticleStore((s) => s.markArticlesBulk);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [pending, setPending] = useState<PendingAction>(null);

  // How many *visible* articles would actually change for each target
  // status — also used to disable a button when it would be a no-op.
  const visibleCounts = useMemo(() => {
    const countFor = (status: ArticleStatus) =>
      visibleArticles.filter((a) => (marks[a.id] ?? null) !== status).length;
    return {
      include: countFor('include'),
      exclude: countFor('exclude'),
      maybe: countFor('maybe'),
      unmark: countFor(null),
    };
  }, [visibleArticles, marks]);

  const requestVisibleAction = (status: ArticleStatus, count: number) => {
    if (count === 0) return;
    setPending({ kind: 'visible', status, count });
  };

  const confirmVisibleAction = () => {
    if (!pending || pending.kind !== 'visible') return;
    const ids = visibleArticles
      .filter((a) => (marks[a.id] ?? null) !== pending.status)
      .map((a) => a.id);
    markArticlesBulk(ids, pending.status);
    setPending(null);
  };

  const requestClearAll = () => {
    if (markedCount === 0) return;
    setPending({ kind: 'clearAllStep1' });
  };

  const confirmClearAllStep1 = () => {
    setPending({ kind: 'clearAllStep2', count: markedCount });
  };

  const confirmClearAllStep2 = () => {
    const ids = articles.filter((a) => marks[a.id]).map((a) => a.id);
    markArticlesBulk(ids, null);
    setPending(null);
  };

  let modal: {
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'default' | 'danger';
    onConfirm: () => void;
  } | null = null;

  if (pending?.kind === 'visible') {
    const label = statusLabel(pending.status);
    const noun = pluralize(pending.count, 'artigo visível', 'artigos visíveis');
    modal = {
      title: pending.status === null ? 'Desmarcar artigos visíveis?' : `${label} artigos visíveis?`,
      message:
        pending.status === null
          ? `Isso vai desmarcar ${pending.count} ${noun} (respeitando os filtros ativos no momento). Confirmar?`
          : `Isso vai marcar ${pending.count} ${noun} como ${label} (respeitando os filtros ativos no momento). Confirmar?`,
      confirmLabel: 'Confirmar',
      variant: pending.status === 'exclude' || pending.status === null ? 'danger' : 'default',
      onConfirm: confirmVisibleAction,
    };
  } else if (pending?.kind === 'clearAllStep1') {
    modal = {
      title: 'Desmarcar TODOS os artigos?',
      message: `Isso vai desmarcar os ${markedCount} ${pluralize(markedCount, 'artigo marcado', 'artigos marcados')} em TODA a coleção, ignorando os filtros ativos no momento. Pode ser desfeito com Ctrl+Z enquanto a sessão estiver aberta. Deseja continuar?`,
      confirmLabel: 'Continuar',
      variant: 'danger',
      onConfirm: confirmClearAllStep1,
    };
  } else if (pending?.kind === 'clearAllStep2') {
    modal = {
      title: 'Confirme novamente',
      message: `Tem certeza? Isso vai desmarcar ${pending.count} ${pluralize(pending.count, 'artigo', 'artigos')}, ignorando os filtros ativos.`,
      confirmLabel: 'Desmarcar tudo',
      variant: 'danger',
      onConfirm: confirmClearAllStep2,
    };
  }

  return (
    <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2.5 flex flex-col gap-2 select-none">
      <span className="text-[11px] font-medium text-[#A3A3A3] uppercase tracking-wide">
        Ações em massa · {visibleArticles.length} visíveis
      </span>

      <div className="flex flex-wrap gap-1.5">
        <BulkButton
          label="Incluir"
          dotClassName="bg-[#16A34A]"
          disabled={visibleCounts.include === 0}
          ariaLabel={`Incluir ${visibleCounts.include} artigos visíveis`}
          onClick={() => requestVisibleAction('include', visibleCounts.include)}
        />
        <BulkButton
          label="Excluir"
          dotClassName="bg-[#DC2626]"
          disabled={visibleCounts.exclude === 0}
          ariaLabel={`Excluir ${visibleCounts.exclude} artigos visíveis`}
          onClick={() => requestVisibleAction('exclude', visibleCounts.exclude)}
        />
        <BulkButton
          label="Talvez"
          dotClassName="bg-[#CA8A04]"
          disabled={visibleCounts.maybe === 0}
          ariaLabel={`Marcar ${visibleCounts.maybe} artigos visíveis como Talvez`}
          onClick={() => requestVisibleAction('maybe', visibleCounts.maybe)}
        />
        <BulkButton
          label="Desmarcar"
          dotClassName="bg-[#D4D4D4]"
          disabled={visibleCounts.unmark === 0}
          ariaLabel={`Desmarcar ${visibleCounts.unmark} artigos visíveis`}
          onClick={() => requestVisibleAction(null, visibleCounts.unmark)}
        />
      </div>

      <div className="pt-1.5 border-t border-[#E5E5E5]">
        <button
          type="button"
          onClick={requestClearAll}
          disabled={markedCount === 0}
          aria-label={`Desmarcar todos os ${markedCount} artigos marcados, ignorando filtros`}
          title="Desmarca todos os artigos marcados na coleção inteira, ignorando os filtros ativos"
          className="text-[11px] font-medium text-[#DC2626] hover:underline disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:no-underline cursor-pointer"
        >
          Desmarcar TODOS ({markedCount})
        </button>
      </div>

      {modal && (
        <ConfirmModal
          isOpen
          title={modal.title}
          message={modal.message}
          confirmLabel={modal.confirmLabel}
          variant={modal.variant}
          onConfirm={modal.onConfirm}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
