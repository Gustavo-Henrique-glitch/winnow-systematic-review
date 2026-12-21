import { useMemo, useState } from 'react';
import { useArticleStore, selectMarkedCount, type ArticleStatus } from '../store/useArticleStore';
import { useFilteredArticlesContext } from '../context/FilteredArticlesContext';
import { useI18n } from '../i18n';
import ConfirmModal from './ConfirmModal';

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
      className="flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClassName}`} />
      <span>{label}</span>
    </button>
  );
}

/**
 * Bulk mark actions for the currently filtered ("visible") article list,
 * plus a filter-independent "Unmark all" action. All actions funnel through
 * markArticlesBulk() so each one is a single undoable step (Ctrl+Z reverts
 * the whole batch).
 */
export default function BulkActionsBar() {
  const { t } = useI18n();
  const marks = useArticleStore((s) => s.marks);
  const articles = useArticleStore((s) => s.articles);
  const markArticlesBulk = useArticleStore((s) => s.markArticlesBulk);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [pending, setPending] = useState<PendingAction>(null);

  // How many visible articles would actually change for each target
  // status — also used to disable a button when it would be a no-op.
  const visibleCounts = useMemo(() => {
    const countFor = (status: ArticleStatus) =>
      visibleArticles.filter((article) => (marks[article.id] ?? null) !== status).length;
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
      .filter((article) => (marks[article.id] ?? null) !== pending.status)
      .map((article) => article.id);
    markArticlesBulk(ids, pending.status);
    setPending(null);
  };

  const requestClearAll = () => {
    if (markedCount === 0) return;
    setPending({ kind: 'clearAllStep1' });
  };

  const confirmClearAllStep2 = () => {
    const ids = articles.filter((article) => marks[article.id]).map((article) => article.id);
    markArticlesBulk(ids, null);
    setPending(null);
  };

  const statusLabel = (status: ArticleStatus) => {
    if (status === 'include') return t('list.include');
    if (status === 'exclude') return t('list.exclude');
    if (status === 'maybe') return t('list.maybe');
    return t('list.unmark');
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
    modal = {
      title:
        pending.status === null
          ? t('bulk.unmarkVisibleTitle', { count: pending.count })
          : t('bulk.markVisibleTitle', { count: pending.count, label }),
      message:
        pending.status === null
          ? t('bulk.unmarkVisibleMessage', { count: pending.count })
          : t('bulk.markVisibleMessage', { count: pending.count, label }),
      confirmLabel: t('common.confirm'),
      variant: pending.status === 'exclude' || pending.status === null ? 'danger' : 'default',
      onConfirm: confirmVisibleAction,
    };
  } else if (pending?.kind === 'clearAllStep1') {
    modal = {
      title: t('bulk.clearAllTitle'),
      message: t('bulk.clearAllMessage', { count: markedCount }),
      confirmLabel: t('common.continue'),
      variant: 'danger',
      onConfirm: () => setPending({ kind: 'clearAllStep2', count: markedCount }),
    };
  } else if (pending?.kind === 'clearAllStep2') {
    modal = {
      title: t('bulk.clearAllStep2Title'),
      message: t('bulk.clearAllStep2Message', { count: pending.count }),
      confirmLabel: t('bulk.confirmUnmarkAll'),
      variant: 'danger',
      onConfirm: confirmClearAllStep2,
    };
  }

  return (
    <div className="flex select-none flex-col gap-2 border-b border-line bg-paper px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-ink-soft">{t('list.bulk')}</span>
        <span className="text-[11.5px] text-muted">{t('list.visible', { count: visibleArticles.length })}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <BulkButton
          label={t('list.include')}
          dotClassName="bg-include"
          disabled={visibleCounts.include === 0}
          ariaLabel={t('list.bulkIncludeAria', { count: visibleCounts.include })}
          onClick={() => requestVisibleAction('include', visibleCounts.include)}
        />
        <BulkButton
          label={t('list.exclude')}
          dotClassName="bg-exclude"
          disabled={visibleCounts.exclude === 0}
          ariaLabel={t('list.bulkExcludeAria', { count: visibleCounts.exclude })}
          onClick={() => requestVisibleAction('exclude', visibleCounts.exclude)}
        />
        <BulkButton
          label={t('list.maybe')}
          dotClassName="bg-maybe"
          disabled={visibleCounts.maybe === 0}
          ariaLabel={t('list.bulkMaybeAria', { count: visibleCounts.maybe })}
          onClick={() => requestVisibleAction('maybe', visibleCounts.maybe)}
        />
        <BulkButton
          label={t('list.unmark')}
          dotClassName="bg-mark-none"
          disabled={visibleCounts.unmark === 0}
          ariaLabel={t('list.bulkUnmarkAria', { count: visibleCounts.unmark })}
          onClick={() => requestVisibleAction(null, visibleCounts.unmark)}
        />
      </div>

      <div className="border-t border-line pt-1.5">
        <button
          type="button"
          onClick={requestClearAll}
          disabled={markedCount === 0}
          title={t('list.clearAllTooltip')}
          className="cursor-pointer text-[11.5px] font-medium text-exclude hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:no-underline"
        >
          {t('list.clearAll', { count: markedCount })}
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
