# src/store

Estado global único via [Zustand](https://github.com/pmndrs/zustand) —
`useArticleStore.ts` é a única store do app. Não há Redux, Context API
genérico, nem múltiplas stores separadas (ver
[`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) para o porquê).

## O que vive aqui

- `articles` / `sourceFileName` — os dados importados do `.ris`
- `marks` — `Record<articleId, ArticleStatus>`, O(1) por artigo
- `undoStack` — histórico de até 50 passos; cada passo (`HistoryEntry`)
  guarda um array de `{articleId, previousStatus}`, não um único artigo —
  é assim que uma ação em massa (Fase M2) desfaz tudo de uma vez com um
  único `Ctrl+Z`
- `filters` — todo o estado dos filtros (básicos + avançados da Fase M3)
- `translationCache` — traduções já feitas, por artigo (Fase M4)
- `selectedId` / `hasUnsavedMarks` — estado de UI que precisa ser
  compartilhado entre componentes não aparentados

## Seletores granulares

Todo componente que lê a store usa um seletor de campo único
(`useArticleStore((s) => s.marks)`), nunca a forma sem seletor
(`useArticleStore()`) — chamar sem seletor subscreve o componente ao
objeto inteiro, re-renderizando em qualquer mudança de estado, mesmo em
campos que o componente nem usa. Também existe `selectMarkedCount`, um
seletor derivado exportado à parte — usado tanto por `Header` quanto por
`App` pra eliminar duplicação de lógica (ver `AUDIT_REPORT.md`, finding
M6).

## `FilteredArticlesContext`

A lista "visível" (artigos após aplicar todos os filtros) **não** vive na
store — é calculada por `useFilteredArticles` e compartilhada via
`src/context/FilteredArticlesContext.tsx`, montado uma vez em `App.tsx`.
Isso evita que cada um dos ~5 componentes que precisam da lista filtrada
recompute o mesmo resultado de forma independente a cada mudança de
filtro.
