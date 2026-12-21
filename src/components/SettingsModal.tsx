import { useState } from 'react';
import { X, Info, GraduationCap, RefreshCw, Download, Trash2 } from 'lucide-react';
import Modal from './Modal';
import { LANGUAGES, useI18n, type LanguageCode } from '../i18n';
import { APP_VERSION } from '../version';
import type { UpdateState } from '../types/update';

interface SettingsModalProps {
  onClose: () => void;
  onShowTutorial: () => void;
  updateStatus: UpdateState;
  onCheckUpdates: () => void;
  onDownloadUpdate: () => void;
  onInstallUpdate: () => void;
  onOpenRelease: () => void;
}

export default function SettingsModal({
  onClose,
  onShowTutorial,
  updateStatus,
  onCheckUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onOpenRelease,
}: SettingsModalProps) {
  const { t, language, setLanguage } = useI18n();
  const [confirmingUninstall, setConfirmingUninstall] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);
  const [uninstallError, setUninstallError] = useState(false);

  const checkBusy = updateStatus.status === 'checking' || updateStatus.status === 'downloading';

  let updateMessage: string | null = null;
  switch (updateStatus.status) {
    case 'checking':
      updateMessage = t('update.checking');
      break;
    case 'not-available':
      updateMessage = t('update.upToDate');
      break;
    case 'available':
      updateMessage = t('update.available', { version: updateStatus.version });
      break;
    case 'downloading':
      updateMessage = t('update.downloading', { percent: updateStatus.percent });
      break;
    case 'downloaded':
      updateMessage = t('update.ready', { version: updateStatus.version });
      break;
    case 'error':
      updateMessage = t('update.error');
      break;
    default:
      break;
  }

  const handleUninstall = async () => {
    const api = window.electronAPI;
    if (!api?.uninstall) {
      setUninstallError(true);
      return;
    }
    setUninstalling(true);
    setUninstallError(false);
    try {
      const result = await api.uninstall();
      if (!result.success) {
        setUninstallError(true);
        setUninstalling(false);
      }
    } catch {
      setUninstallError(true);
      setUninstalling(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="settings-title" widthClassName="max-w-[520px]">
      <div className="flex items-start justify-between gap-4">
        <h2 id="settings-title" className="font-serif text-[26px] font-medium leading-tight">
          {t('settings.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-paper hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <label htmlFor="settings-language" className="text-[13px] font-semibold text-ink">
          {t('settings.language')}
        </label>
        <select
          id="settings-language"
          value={language}
          onChange={(event) => setLanguage(event.target.value as LanguageCode)}
          className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[13.5px] text-ink focus:border-accent focus:outline-none"
        >
          {LANGUAGES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.nativeName}
              {item.nativeName !== item.englishName ? ` — ${item.englishName}` : ''}
            </option>
          ))}
        </select>
        <p className="text-[12.5px] leading-relaxed text-muted">{t('settings.languageHelp')}</p>
      </div>

      <div className="mt-6 flex gap-3 rounded-xl border border-line bg-paper p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div>
          <h3 className="text-[13px] font-semibold text-ink">{t('settings.translation')}</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{t('settings.translationHelp')}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onShowTutorial}
        className="mt-5 flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
      >
        <GraduationCap className="h-4 w-4 text-muted" />
        {t('settings.showTutorial')}
      </button>

      {updateStatus.status !== 'unsupported' && (
        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-[13px] font-semibold text-ink">{t('settings.updates')}</h3>
          {updateMessage && (
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{updateMessage}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCheckUpdates}
              disabled={checkBusy}
              className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-muted ${checkBusy ? 'motion-safe:animate-spin' : ''}`} />
              {t('update.check')}
            </button>

            {updateStatus.status === 'available' && (
              <button
                type="button"
                onClick={updateStatus.canAutoInstall ? onDownloadUpdate : onOpenRelease}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-strong"
              >
                <Download className="h-3.5 w-3.5" />
                {updateStatus.canAutoInstall ? t('update.download') : t('update.downloadFromGitHub')}
              </button>
            )}

            {updateStatus.status === 'downloaded' && (
              <button
                type="button"
                onClick={onInstallUpdate}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-accent-strong"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('update.restartAndInstall')}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 border-t border-line pt-5">
        {!confirmingUninstall ? (
          <button
            type="button"
            onClick={() => {
              setConfirmingUninstall(true);
              setUninstallError(false);
            }}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-line px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('settings.uninstall')}
          </button>
        ) : (
          <div className="rounded-xl border border-[#f0c9c4] bg-[#fdf4f2] p-4">
            <p className="text-[13px] font-semibold text-[#8a2c20]">{t('uninstall.title')}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{t('uninstall.body')}</p>
            {uninstallError && (
              <p className="mt-2 text-[12px] font-medium text-[#8a2c20]">{t('uninstall.error')}</p>
            )}
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingUninstall(false)}
                disabled={uninstalling}
                className="flex h-9 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper disabled:opacity-50"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleUninstall()}
                disabled={uninstalling}
                className="flex h-9 cursor-pointer items-center justify-center rounded-xl bg-[#b42318] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#951b12] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('uninstall.confirm')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-7 flex items-center justify-between gap-4 border-t border-line pt-5">
        <span className="text-[12px] text-muted">{t('settings.version', { version: APP_VERSION })}</span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 cursor-pointer items-center justify-center rounded-xl bg-accent px-5 text-[13px] font-medium text-white transition-colors hover:bg-accent-strong"
        >
          {t('settings.done')}
        </button>
      </div>
    </Modal>
  );
}
