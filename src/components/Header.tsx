import { useState } from 'react';
import { useArticleStore } from '../store/useArticleStore';

export default function Header() {
  const { setArticles, sourceFileName } = useArticleStore();
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const handleImport = async () => {
    if (window.electronAPI?.openRisFile) {
      try {
        const res = await window.electronAPI.openRisFile();
        if (res && !res.canceled) {
          if (res.error) {
            showToast(`Erro: ${res.error}`);
          } else if (res.articles && res.fileName) {
            setArticles(res.articles, res.fileName);
            showToast(`${res.articles.length} artigos carregados`);
          }
        }
      } catch (err: unknown) {
        showToast('Erro ao importar arquivo');
      }
    } else {
      // Fallback para desenvolvimento web local
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.ris,.txt';
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const buffer = await file.arrayBuffer();
          const { parseRisBuffer } = await import('../parsers/risParser');
          const articles = parseRisBuffer(buffer);
          setArticles(articles, file.name);
          showToast(`${articles.length} artigos carregados`);
        }
      };
      input.click();
    }
  };

  return (
    <header className="h-[56px] px-4 flex items-center justify-between border-b border-neutral-200 bg-neutral-50 shrink-0">
      <div className="flex items-center gap-4">
        <h1 className="font-semibold text-neutral-800 text-sm">
          Article Screener
        </h1>
        {sourceFileName && (
          <span className="text-xs text-neutral-500 font-mono truncate max-w-[200px]" title={sourceFileName}>
            {sourceFileName}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {toast && (
          <div className="text-xs bg-neutral-900 text-white px-3 py-1.5 rounded shadow-sm animate-fade-in">
            {toast}
          </div>
        )}

        <button
          onClick={handleImport}
          className="px-3 py-1.5 text-xs font-medium border border-neutral-300 rounded bg-white hover:bg-neutral-100 text-neutral-800 transition-colors"
        >
          Importar .ris
        </button>

        <div className="text-xs text-neutral-500 border border-dashed border-neutral-300 px-3 py-1 rounded">
          Contadores (placeholder)
        </div>
      </div>
    </header>
  );
}
