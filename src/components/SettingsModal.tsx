import { X, Info, GraduationCap } from 'lucide-react';
import Modal from './Modal';
import { LANGUAGES, useI18n, type LanguageCode } from '../i18n';
import { APP_VERSION } from '../version';

interface SettingsModalProps {
  onClose: () => void;
  onShowTutorial: () => void;
}

export default function SettingsModal({ onClose, onShowTutorial }: SettingsModalProps) {
  const { t, language, setLanguage } = useI18n();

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
