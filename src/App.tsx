import { useState, useEffect } from 'react';
import Header from './components/Header';
import FilterSidebar from './components/FilterSidebar';
import ArticleList from './components/ArticleList';
import ArticleDetail from './components/ArticleDetail';
import ExportModal from './components/ExportModal';
import UnsavedWorkModal from './components/UnsavedWorkModal';
import Onboarding from './components/Onboarding';
import SettingsModal from './components/SettingsModal';
import UpdateBanner from './components/UpdateBanner';
import { useArticleStore, selectMarkedCount } from './store/useArticleStore';
import { FilteredArticlesProvider, useFilteredArticlesContext } from './context/FilteredArticlesContext';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useUpdater } from './hooks/useUpdater';
import { useI18n, type LanguageCode } from './i18n';
import { APP_VERSION } from './version';
import { hasCompletedOnboarding, markOnboardingCompleted } from './utils/onboarding';

function shouldShowOnboarding(): boolean {
  try {
    return !hasCompletedOnboarding(window.localStorage, APP_VERSION);
  } catch {
    return true;
  }
}

export default function App() {
  return (
    <FilteredArticlesProvider>
      <AppContent />
    </FilteredArticlesProvider>
  );
}

function AppContent() {
  const { language, setLanguage, t } = useI18n();
  const updater = useUpdater();
  const hasUnsavedMarks = useArticleStore((s) => s.hasUnsavedMarks);
  const setHasUnsavedMarks = useArticleStore((s) => s.setHasUnsavedMarks);
  const clearTranslations = useArticleStore((s) => s.clearTranslations);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isExitExportModalOpen, setIsExitExportModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(shouldShowOnboarding);
  const [onboardingMode, setOnboardingMode] = useState<'firstRun' | 'tutorial'>('firstRun');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useKeyboardShortcuts(visibleArticles);

  // Cached translations belong to the previous target language.
  useEffect(() => {
    clearTranslations();
  }, [language, clearTranslations]);

  // Intercept window close to warn about unsaved marks.
  useEffect(() => {
    const api = window.electronAPI;
    if (api?.onBeforeClose) {
      const unsubscribe = api.onBeforeClose(() => {
        if (hasUnsavedMarks && markedCount > 0) {
          setIsExitConfirmOpen(true);
        } else {
          api.forceClose?.();
        }
      });
      return () => {
        if (typeof unsubscribe === 'function') unsubscribe();
      };
    }

    // Browser fallback only: in Electron this beforeunload handler cancels
    // forceClose and the updater's quitAndInstall when marks are unsaved.
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedMarks && markedCount > 0) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedMarks, markedCount]);

  const handleExitExportSuccess = () => {
    setHasUnsavedMarks(false);
    setIsExitExportModalOpen(false);
    if (window.electronAPI?.forceClose) {
      window.electronAPI.forceClose();
    }
  };

  const handleOnboardingFinish = (selectedLanguage: LanguageCode) => {
    if (onboardingMode === 'firstRun') {
      setLanguage(selectedLanguage);
      try {
        markOnboardingCompleted(window.localStorage, APP_VERSION);
      } catch {
        // Storage can be unavailable; onboarding simply shows again next launch.
      }
    }
    setIsOnboardingOpen(false);
    setOnboardingMode('firstRun');
  };

  const handleInstallUpdate = () => {
    if (hasUnsavedMarks && markedCount > 0 && !window.confirm(t('update.confirmRestart'))) {
      return;
    }
    updater.install();
  };

  return (
    <div className="flex h-full w-full select-none flex-col overflow-hidden bg-canvas text-ink">
      <Header onOpenSettings={() => setIsSettingsOpen(true)} />
      <UpdateBanner
        status={updater.status}
        onDownload={updater.download}
        onInstall={handleInstallUpdate}
        onOpenRelease={updater.openRelease}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <FilterSidebar />
        <ArticleList />
        <ArticleDetail />
      </div>

      {isSettingsOpen && (
        <SettingsModal
          onClose={() => setIsSettingsOpen(false)}
          onShowTutorial={() => {
            setIsSettingsOpen(false);
            setOnboardingMode('tutorial');
            setIsOnboardingOpen(true);
          }}
          updateStatus={updater.status}
          onCheckUpdates={updater.check}
          onDownloadUpdate={updater.download}
          onInstallUpdate={handleInstallUpdate}
          onOpenRelease={updater.openRelease}
        />
      )}

      {isOnboardingOpen && <Onboarding mode={onboardingMode} onFinish={handleOnboardingFinish} />}

      <UnsavedWorkModal
        isOpen={isExitConfirmOpen}
        type="exit"
        markedCount={markedCount}
        onExport={() => {
          setIsExitConfirmOpen(false);
          setIsExitExportModalOpen(true);
        }}
        onProceedWithoutExport={() => {
          setIsExitConfirmOpen(false);
          if (window.electronAPI?.forceClose) {
            window.electronAPI.forceClose();
          }
        }}
        onCancel={() => setIsExitConfirmOpen(false)}
      />

      <ExportModal
        isOpen={isExitExportModalOpen}
        onClose={() => setIsExitExportModalOpen(false)}
        onSuccess={handleExitExportSuccess}
      />
    </div>
  );
}
