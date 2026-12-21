import { useState, useEffect } from 'react';
import Header from './components/Header';
import FilterSidebar from './components/FilterSidebar';
import ArticleList from './components/ArticleList';
import ArticleDetail from './components/ArticleDetail';
import ExportModal from './components/ExportModal';
import UnsavedWorkModal from './components/UnsavedWorkModal';
import Onboarding from './components/Onboarding';
import SettingsModal from './components/SettingsModal';
import { useArticleStore, selectMarkedCount } from './store/useArticleStore';
import { FilteredArticlesProvider, useFilteredArticlesContext } from './context/FilteredArticlesContext';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useI18n, type LanguageCode } from './i18n';

const ONBOARDING_KEY = 'winnow.onboarded';

function hasCompletedOnboarding(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === '1';
  } catch {
    return false;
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
  const { language, setLanguage } = useI18n();
  const hasUnsavedMarks = useArticleStore((s) => s.hasUnsavedMarks);
  const setHasUnsavedMarks = useArticleStore((s) => s.setHasUnsavedMarks);
  const clearTranslations = useArticleStore((s) => s.clearTranslations);
  const markedCount = useArticleStore(selectMarkedCount);
  const { visibleArticles } = useFilteredArticlesContext();

  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isExitExportModalOpen, setIsExitExportModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => !hasCompletedOnboarding());
  const [onboardingMode, setOnboardingMode] = useState<'firstRun' | 'tutorial'>('firstRun');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useKeyboardShortcuts(visibleArticles);

  // Cached translations belong to the previous target language.
  useEffect(() => {
    clearTranslations();
  }, [language, clearTranslations]);

  // Intercept window close to warn about unsaved marks.
  useEffect(() => {
    if (window.electronAPI?.onBeforeClose) {
      window.electronAPI.onBeforeClose(() => {
        if (hasUnsavedMarks && markedCount > 0) {
          setIsExitConfirmOpen(true);
        } else {
          window.electronAPI?.forceClose?.();
        }
      });
    }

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
        window.localStorage.setItem(ONBOARDING_KEY, '1');
      } catch {
        // Storage can be unavailable; onboarding simply shows again next launch.
      }
    }
    setIsOnboardingOpen(false);
    setOnboardingMode('firstRun');
  };

  return (
    <div className="flex h-full w-full select-none flex-col overflow-hidden bg-canvas text-ink">
      <Header onOpenSettings={() => setIsSettingsOpen(true)} />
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
