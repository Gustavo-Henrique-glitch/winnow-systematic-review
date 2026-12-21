import { Download, RefreshCw } from 'lucide-react';
import type { UpdateState } from '../types/update';
import { useI18n } from '../i18n';

interface UpdateBannerProps {
  status: UpdateState;
  onDownload: () => void;
  onInstall: () => void;
  onOpenRelease: () => void;
}

export default function UpdateBanner({
  status,
  onDownload,
  onInstall,
  onOpenRelease,
}: UpdateBannerProps) {
  const { t } = useI18n();

  if (status.status !== 'available' && status.status !== 'downloading' && status.status !== 'downloaded') {
    return null;
  }

  let message = '';
  if (status.status === 'available') {
    message = t('update.available', { version: status.version });
  } else if (status.status === 'downloading') {
    message = t('update.downloading', { percent: status.percent });
  } else {
    message = t('update.ready', { version: status.version });
  }

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-accent-soft px-5 py-2.5 text-[13px] text-ink"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-accent">
          <Download className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{message}</p>
          {status.status === 'downloading' && (
            <div className="mt-1.5 h-1.5 w-full max-w-[360px] overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${status.percent}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {status.status === 'available' && (
        <button
          type="button"
          onClick={status.canAutoInstall ? onDownload : onOpenRelease}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-strong"
        >
          <Download className="h-3.5 w-3.5" />
          {status.canAutoInstall ? t('update.download') : t('update.downloadFromGitHub')}
        </button>
      )}

      {status.status === 'downloaded' && (
        <button
          type="button"
          onClick={onInstall}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-strong"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('update.restartAndInstall')}
        </button>
      )}
    </div>
  );
}
