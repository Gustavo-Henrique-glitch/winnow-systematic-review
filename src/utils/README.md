# src/utils

Funções puras que combinam dados de `src/parsers` com o estado da aplicação
(filtros, marcações) — a camada entre "como detectar X" (`parsers/`) e "o
que a UI mostra" (`components/`).

## `filterArticles.ts`

Aplica todos os filtros (busca booleana, ano, termos de exclusão, tipo de
estudo, N de participantes, termos obrigatórios, status de marcação,
idioma) em **AND** sobre a lista de artigos, e por último aplica a
ordenação escolhida. Única função pública: `filterArticles(articles,
filters, booleanAst, marks)`.

Cada filtro fica inativo no seu valor "vazio" por padrão (array vazio,
`null`, `'all'`), exceto `statusFilter`, que já nasce com tudo marcado como
visível — ver os comentários no próprio arquivo pra cada caso específico
(ex: por que um artigo sem N detectável nunca é excluído pelo filtro de
participantes).

## `exportFormats.ts`

Gera o conteúdo final dos arquivos exportados:

- `generateRisExport(items)` — RIS com CRLF, reconstruindo parágrafos do
  abstract como linhas de continuação separadas por linha em branco (pra
  não quebrar o round-trip quando o abstract tem `\n` internos — ver
  `risParser.ts` sobre preservação de parágrafos)
- `generateCsvExport(items)` — CSV com BOM UTF-8 (abre direto no Excel sem
  corromper acentos), escapamento via `papaparse`
- `getArticlesForExport(articles, marks, scope)` — filtra por escopo
  (Apenas Incluídos / Incluídos+Talvez / Todos os marcados) antes de gerar
  qualquer um dos dois formatos acima
