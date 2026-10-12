import Header from './components/Header';
import FilterSidebar from './components/FilterSidebar';
import ArticleList from './components/ArticleList';
import ArticleDetail from './components/ArticleDetail';
import { useArticleStore } from './store/useArticleStore';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

export default function App() {
  const { articles } = useArticleStore();

  // Ativa atalhos de teclado globais (I, E, T, Setas, Ctrl+Z)
  useKeyboardShortcuts(articles);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white text-neutral-900 select-none">
      <Header />
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <FilterSidebar />
        <ArticleList />
        <ArticleDetail />
      </div>
    </div>
  );
}
