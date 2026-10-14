# i18n — estado atual (Fase M5.5)

Este diretório contém a estrutura de internacionalização do app, preparada
mas **deliberadamente não totalmente aplicada ainda** (conforme o escopo
pedido pra esta fase: preparar o terreno, não traduzir tudo de uma vez).

## O que já está pronto

- `pt.json` e `en.json` cobrem **todas** as strings de UI identificadas em
  todo o app (header, filtros, lista, detalhe do artigo, tradução, ações em
  massa, modais, exportação) — mesmo nos componentes que ainda não foram
  convertidos para usar `t()`.
- `src/i18n/index.ts` inicializa o `i18next` com `pt` como idioma padrão e
  único ativo no momento.
- `tsconfig.app.json` tem `resolveJsonModule: true` pra permitir importar
  os `.json` diretamente com tipos.

## O que está efetivamente ligado a `t()`

- `src/components/Header.tsx` — convertido por completo, serve de prova de
  que o padrão funciona ponta a ponta (incluindo interpolação de variáveis,
  ex: `{{count}} artigos carregados`).
- `src/components/ArticleList.tsx` — a tooltip de status (`title`) do ponto
  colorido na lista, que antes vazava o valor interno em inglês
  (`Marcado: include`) direto pro usuário — era o item **B5** do
  `AUDIT_REPORT.md`. Esse era o único bug real relacionado a i18n já
  identificado, por isso foi corrigido já nesta fase.

## O que ainda renderiza texto em português direto no JSX

`FilterSidebar.tsx`, `ArticleDetail.tsx`, `BulkActionsBar.tsx`,
`ConfirmModal.tsx`, `UnsavedWorkModal.tsx` e `ExportModal.tsx` continuam com
os textos como literais no código. As chaves equivalentes **já existem**
em `pt.json`/`en.json` prontas pra uso — converter cada componente é
mecânico (importar `useTranslation`, trocar o literal por `t('chave')`),
mas não foi feito ainda pra não arriscar uma refatoração grande e arriscada
em um único commit sem necessidade imediata (não há seletor de idioma na
UI ainda).

## Para ativar um seletor de idioma no futuro

1. Converter os componentes restantes pra usar `t()` (mecânico, componente
   por componente).
2. Adicionar um controle de UI (ex: dropdown nas configurações) chamando
   `i18n.changeLanguage('en' | 'pt')`.
3. Opcionalmente, persistir a escolha (ex: `localStorage`) e ler na
   inicialização em `src/i18n/index.ts`.
