import { useMemo, useState } from 'react';
import { Upload, Keyboard, Languages, Info, Search, Check, X } from 'lucide-react';
import {
  LANGUAGES,
  detectSystemLanguage,
  getLanguage,
  languageName,
  useI18n,
  type LanguageCode,
  type MessageKey,
} from '../i18n';
import Logo from './Logo';

interface OnboardingProps {
  mode: 'firstRun' | 'tutorial';
  onFinish: (language: LanguageCode) => void;
}

const TUTORIAL_ITEMS: {
  icon: typeof Upload;
  titleKey: MessageKey;
  bodyKey: MessageKey;
  keys?: string[];
}[] = [
  { icon: Upload, titleKey: 'onboarding.tut1Title', bodyKey: 'onboarding.tut1Body' },
  { icon: Keyboard, titleKey: 'onboarding.tut2Title', bodyKey: 'onboarding.tut2Body', keys: ['I', 'E', 'T', 'Ctrl+Z'] },
  { icon: Languages, titleKey: 'onboarding.tut3Title', bodyKey: 'onboarding.tut3Body' },
];

export default function Onboarding({ mode, onFinish }: OnboardingProps) {
  const { t, language } = useI18n();
  const detected = useMemo(() => detectSystemLanguage(), []);
  const [step, setStep] = useState<'language' | 'tutorial'>(mode === 'firstRun' ? 'language' : 'tutorial');
  const [selected, setSelected] = useState<LanguageCode>(language);
  const [choosing, setChoosing] = useState(false);
  const [search, setSearch] = useState('');

  const filteredLanguages = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return LANGUAGES;
    return LANGUAGES.filter(
      (item) =>
        item.nativeName.toLowerCase().includes(term) ||
        item.englishName.toLowerCase().includes(term) ||
        item.code.includes(term),
    );
  }, [search]);

  const detectedInfo = getLanguage(detected);

  return (
    <div
      className="fixed inset-0 z-[80] overflow-y-auto bg-canvas"
      style={{
        backgroundImage:
          'radial-gradient(1100px 560px at 12% -12%, #dce9e1 0%, transparent 60%), radial-gradient(900px 520px at 102% 112%, #f2e8d5 0%, transparent 55%)',
      }}
    >
      <div className="flex min-h-full items-center justify-center p-5">
        <div className="relative w-full max-w-[880px] rounded-3xl border border-line bg-surface p-8 shadow-[0_36px_90px_-40px_rgba(23,34,29,0.5)] sm:p-10">
          {mode === 'tutorial' && (
            <button
              type="button"
              onClick={() => onFinish(selected)}
              aria-label={t('common.close')}
              className="absolute right-5 top-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-muted transition-colors hover:bg-paper hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="mb-8 flex items-center justify-between gap-4 pr-10">
            <div className="flex items-center gap-3">
              <Logo className="h-10 w-10" />
              <div>
                <p className="font-serif text-[22px] font-semibold leading-none tracking-tight">{t('app.name')}</p>
                <p className="mt-1 text-[12px] text-muted">{t('app.tagline')}</p>
              </div>
            </div>
            {mode === 'firstRun' && (
              <span className="rounded-full border border-line bg-paper px-3 py-1 text-[11.5px] font-medium text-muted">
                {t('onboarding.step', { current: step === 'language' ? 1 : 2, total: 2 })}
              </span>
            )}
          </div>

          {step === 'language' ? (
            <div className="motion-safe:animate-rise">
              <h1 className="font-serif text-[34px] font-medium leading-[1.12] tracking-tight">
                {t('onboarding.languageTitle')}
              </h1>
              <p className="mt-3 max-w-[58ch] text-[14.5px] leading-relaxed text-ink-soft">
                {t('onboarding.languageBody')}
              </p>

              {!choosing && detectedInfo && (
                <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-muted">
                      {t('onboarding.detected', { language: detectedInfo.nativeName })}
                    </p>
                    <p className="mt-1 font-serif text-[26px] font-medium leading-tight">
                      {detectedInfo.nativeName}
                      <span className="ml-2 font-sans text-[13px] font-normal text-muted">
                        {detectedInfo.englishName}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(detected);
                      setStep('tutorial');
                    }}
                    className="flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-accent-strong"
                  >
                    <Check className="h-4 w-4" />
                    {t('onboarding.confirm', { language: detectedInfo.nativeName })}
                  </button>
                </div>
              )}

              {!choosing ? (
                <button
                  type="button"
                  onClick={() => setChoosing(true)}
                  className="mt-4 cursor-pointer text-[13px] font-medium text-accent underline-offset-4 hover:underline"
                >
                  {t('onboarding.chooseAnother')}
                </button>
              ) : (
                <div className="mt-6">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                    <input
                      type="text"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={t('onboarding.searchLanguage')}
                      aria-label={t('onboarding.searchLanguage')}
                      className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-[13.5px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div className="mt-3 grid max-h-[280px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {filteredLanguages.map((item) => {
                      const isSelected = selected === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => setSelected(item.code)}
                          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-start transition-colors ${
                            isSelected
                              ? 'border-accent bg-accent-soft'
                              : 'border-line bg-surface hover:bg-paper'
                          }`}
                        >
                          <span>
                            <span className="block text-[13.5px] font-medium text-ink">{item.nativeName}</span>
                            <span className="block text-[11.5px] text-muted">{item.englishName}</span>
                          </span>
                          {isSelected && <Check className="h-4 w-4 shrink-0 text-accent" />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setChoosing(false);
                        setSelected(language);
                      }}
                      className="cursor-pointer text-[13px] font-medium text-muted hover:text-ink"
                    >
                      {t('common.back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep('tutorial')}
                      className="flex h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-accent-strong"
                    >
                      {t('onboarding.confirm', { language: languageName(selected) })}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="motion-safe:animate-rise">
              <h1 className="font-serif text-[32px] font-medium leading-[1.14] tracking-tight">
                {mode === 'firstRun' ? t('onboarding.welcomeTitle') : t('onboarding.tutorialTitle')}
              </h1>
              {mode === 'firstRun' && (
                <p className="mt-3 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-soft">
                  {t('onboarding.welcomeBody')}
                </p>
              )}

              <ol className="mt-7 flex flex-col gap-3">
                {TUTORIAL_ITEMS.map(({ icon: Icon, titleKey, bodyKey, keys }) => (
                  <li key={titleKey} className="flex gap-4 rounded-2xl border border-line bg-paper p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[14px] font-semibold text-ink">{t(titleKey)}</h2>
                      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{t(bodyKey)}</p>
                      {keys && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {keys.map((key) => (
                            <kbd
                              key={key}
                              className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-soft"
                            >
                              {key}
                            </kbd>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-5 flex gap-3 rounded-xl border border-line bg-accent-soft/60 p-3.5 text-[12px] leading-relaxed text-ink-soft">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p>{t('onboarding.translationNote')}</p>
              </div>

              <div className="mt-7 flex items-center justify-between gap-3">
                {mode === 'firstRun' ? (
                  <button
                    type="button"
                    onClick={() => setStep('language')}
                    className="cursor-pointer text-[13px] font-medium text-muted hover:text-ink"
                  >
                    {t('common.back')}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => onFinish(selected)}
                  className="flex h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-6 text-[13.5px] font-medium text-white transition-colors hover:bg-accent-strong"
                >
                  {mode === 'firstRun' ? t('onboarding.start') : t('settings.done')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
