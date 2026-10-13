import { useState, useEffect } from 'react';
import Header from './components/Header';
import FilterSidebar from './components/FilterSidebar';
import ArticleList from './components/ArticleList';
import ArticleDetail from './components/ArticleDetail';
import ExportModal from './components/ExportModal';
import UnsavedWorkModal from './components/UnsavedWorkModal';
import { useArticleStore } from './store/useArticleStore';
import { FilteredArticlesProvider, useFilteredArticlesContext } from './context/FilteredArticlesContext';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

export default function App() {
  return (
    <FilteredArticlesProvider>
      <AppContent />
    </FilteredArticlesProvider>
  );
}

function AppContent() {
  const marks = useArticleStore((s) => s.marks);
  const hasUnsavedMarks = useArticleStore((s) => s.hasUnsavedMarks);
  const setHasUnsavedMarks = useArticleStore((s) => s.setHasUnsavedMarks);
  const { visibleArticles } = useFilteredArticlesContext();

  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isExitExportModalOpen, setIsExitExportModalOpen] = useState(false);

  // Ativa atalhos de teclado globais operando na lista filtrada visível
  useKeyboardShortcuts(visibleArticles);

  const markedCount = Object.values(marks).filter(Boolean).length;

  // Intercepta fechamento da janela (Fase 9)
  useEffect(() => {
    // Electron IPC hook
    if (window.electronAPI?.onBeforeClose) {
      window.electronAPI.onBeforeClose(() => {
        if (hasUnsavedMarks && markedCount > 0) {
          setIsExitConfirmOpen(true);
        } else {
          window.electronAPI?.forceClose?.();
        }
      });
    }

    // Web browser fallback
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedMarks && markedCount > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedMarks, markedCount]);

  const handleExitExportSuccess = () => {
    setHasUnsavedMarks(false);
    setIsExitExportModalOpen(false);
    // Fecha a aplicação após exportação concluída
    if (window.electronAPI?.forceClose) {
      window.electronAPI.forceClose();
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white text-neutral-900 select-none">
      <Header />
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <FilterSidebar />
        <ArticleList />
        <ArticleDetail />
      </div>

      {/* Modal de confirmação antes de sair (Fase 9) */}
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

      {/* Modal de exportação engatilhado pelo fluxo de saída */}
      <ExportModal
        isOpen={isExitExportModalOpen}
        onClose={() => setIsExitExportModalOpen(false)}
        onSuccess={handleExitExportSuccess}
      />
    </div>
  );
}
