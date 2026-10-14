# Arquitetura

Este documento explica decisões técnicas que não são óbvias só de ler o
código — o quê já está nos arquivos; o porquê está aqui.

## Por que Electron

O requisito inicial do projeto era rodar **100% offline**, sem backend
próprio, distribuído como um único executável que um pesquisador sem
conhecimento técnico pudesse abrir com dois cliques — sem instalar Node,
Python, ou qualquer runtime separado. Isso descarta uma aplicação web pura
(precisaria de servidor, ou pelo menos de o usuário saber rodar um). Entre
as alternativas desktop (Electron, Tauri, aplicação nativa por plataforma),
Electron foi escolhido por:

- Stack 100% TypeScript/React, sem precisar aprender Rust (Tauri) ou uma
  linguagem nativa por plataforma
- Ecossistema maduro de bibliotecas de parsing/UI em JS que o projeto já
  usa (`papaparse`, `@tanstack/react-virtual`, etc.)
- `electron-builder` resolve o empacotamento multiplataforma (portable
  `.exe` pro Windows, `.AppImage` pro Linux) sem configuração exótica

O custo — bundle maior que uma alternativa nativa — foi aceito
conscientemente dado o contexto (ferramenta de pesquisa, não um produto
para distribuição em massa onde cada MB importa).

## Segurança do processo Electron

`contextIsolation: true` e `nodeIntegration: false` em
`electron/main.ts` — o processo renderer (onde o React roda) não tem
acesso direto a Node.js/filesystem. Toda operação que precisa de acesso ao
sistema (diálogo de arquivo, leitura/escrita, `shell.openExternal`, cache
de modelo de tradução) passa por `ipcMain.handle` no processo main e é
exposta ao renderer via `contextBridge` em `electron/preload.ts` — nunca
diretamente. Isso limita o que um `.ris` malicioso ou uma dependência npm
comprometida conseguiria fazer mesmo que injetasse código no renderer.

## Por que Zustand e não Redux (ou Context API puro)

O estado global do app (`src/store/useArticleStore.ts`) é relativamente
simples — um array de artigos, um mapa de marcações, filtros, seleção — sem
necessidade de middleware complexo, time-travel debugging, ou a quantidade
de boilerplate que Redux exige (actions, reducers, selectors como conceitos
separados). Zustand dá a mesma ideia de "uma store, seletores granulares
pra evitar re-render desnecessário" com uma fração do código.

A armadilha mais comum do Zustand — chamar o hook sem seletor
(`useArticleStore()`), que subscreve o componente ao objeto inteiro e
causa re-render em qualquer mudança de estado — foi identificada durante
uma auditoria do projeto (`AUDIT_REPORT.md`, finding A3) e corrigida:
**todo** componente usa um seletor de campo único. Um seletor derivado
(`selectMarkedCount`) também existe para evitar duplicar a mesma lógica de
contagem em dois componentes diferentes.

A lista de artigos "visível" (após aplicar filtros) deliberadamente **não**
mora na store — é cara de calcular (varre todos os artigos a cada mudança
de filtro) e é consumida por ~5 componentes. Em vez de cada um recalcular
de forma independente (o que acontecia antes de outra correção do mesmo
audit, finding A4), ela é calculada uma vez em `FilteredArticlesContext`
(Context API comum, montado uma vez em `App.tsx`) e compartilhada.

## Como o parser booleano funciona (Shunting-Yard)

`src/parsers/booleanParser.ts` implementa o algoritmo
[Shunting-Yard](https://en.wikipedia.org/wiki/Shunting_yard_algorithm) de
Dijkstra para converter uma expressão booleana em texto
(`schizophrenia AND (wearable OR smartphone) NOT "case report"`) numa
árvore sintática (AST) avaliável, sem nunca usar `eval`/`new Function`.

Fluxo:

1. **`tokenizeQuery`** — varre a string caractere por caractere, emitindo
   tokens (`TERM`, `AND`, `OR`, `NOT`, `LPAREN`, `RPAREN`). Frases entre
   aspas viram um único token `TERM` com o texto completo.
2. **`parseTokensToAst`** — o Shunting-Yard propriamente dito: mantém uma
   pilha de operadores e uma pilha de saída, empilhando/desempilhando
   conforme a precedência (`NOT` > `AND` > `OR`, codificada em
   `precedence`). Parênteses forçam a resolução de tudo que está "dentro"
   deles antes de continuar. O resultado é uma árvore binária (`BooleanNode`)
   — nós `AND`/`OR` têm `left`/`right`, nós `NOT` têm `child`, folhas são
   `TERM`.
3. **`evaluateAst`** — percorre a árvore recursivamente contra um texto já
   normalizado (`normalizeSearchText`: NFD + remove diacríticos +
   lowercase), retornando um booleano. Cada tipo de nó mapeia direto para
   o operador lógico equivalente do JavaScript (`&&`, `||`, `!`).

Erros de sintaxe (parênteses desbalanceados, operador sem operando, aspas
não fechadas) são detectados durante o parsing e retornados como mensagem
de erro amigável — nunca lançam uma exceção não tratada que quebraria a
UI.

## Como a tradução offline (Bergamot) foi integrada

Ver [`src/services/README.md`](../src/services/README.md) para a visão
geral da API. Os detalhes de integração que não são óbvios:

- **O pacote**: `@mkljczk/bergamot-translator`, um fork da comunidade
  mantido no Codeberg — o repositório original da Mozilla
  (`mozilla/bergamot-translator`) está arquivado. O motor em si continua
  vivo (é o que o Firefox Translations usa), só a distribuição mudou de
  mãos.
- **O registry de modelos**: a lib aceita um `registryUrl` configurável
  apontando pra um JSON listando os modelos disponíveis. Existem (pelo
  menos) duas versões em uso no ecossistema Mozilla: uma hospedada no
  Google Cloud Storage (mais nova) com nomes de arquivo *relativos*, e uma
  hospedada na AWS S3 (o default do próprio pacote) com URLs *absolutas*.
  A versão instalada da lib só sabe resolver a segunda — usar a primeira
  produz `net::ERR_FILE_NOT_FOUND` silencioso (o nome de arquivo relativo
  é interpretado como um caminho `file://` local). Isso só foi descoberto
  testando de verdade dentro do Electron empacotado; `REGISTRY_URL` em
  `translator.ts` está pinado na URL S3 por esse motivo exato, documentado
  no próprio código.
- **O Worker**: a lib carrega seu próprio Web Worker (que por sua vez
  carrega o `.wasm`) a partir de um caminho relativo calculado em tempo de
  execução — não é uma string literal estática, então o Vite não consegue
  detectar e empacotar esse arquivo automaticamente (o jeito usual de
  empacotar workers com Vite exige `new Worker(new URL('./x.js',
  import.meta.url))` com uma string literal). A solução foi copiar os
  arquivos do worker (`translator-worker.js`,
  `bergamot-translator-worker.{js,wasm}`) pra `public/bergamot-worker/`,
  que o Vite copia verbatim tanto em dev quanto em produção, e resolver a
  URL manualmente em `resolveWorkerUrl()` a partir de
  `window.location.href` — funciona igual em `http://localhost` (dev) e
  `file://.../dist/index.html` (empacotado), sem depender de nenhuma
  mágica de bundler.
- **Cache em disco**: o processo renderer não tem acesso a filesystem
  (`nodeIntegration: false`), então o cache dos ~17-22MB de arquivos do
  modelo (pra não baixar de novo a cada sessão) é implementado como um
  par de handlers IPC (`translationCache:read`/`write` em
  `electron/main.ts`) que leem/escrevem em `app.getPath('userData')`, com
  `ElectronCachingBacking` (em `translator.ts`) chamando esses handlers
  via `window.electronAPI` em vez de acessar `fs` diretamente.
- **CSP**: WASM precisa de `'wasm-unsafe-eval'` no `script-src` (mais
  restrito que `'unsafe-eval'` — não permite `eval()` de JS arbitrário,
  só compilação de módulos WebAssembly), e o domínio do registry de
  modelos precisa estar em `connect-src`. Ambos só no CSP de produção
  (`vite.config.ts`) — o dev server do Vite não tem CSP nenhum, por outro
  motivo documentado no mesmo arquivo (o script inline do React Fast
  Refresh quebraria sob um `script-src` estrito).
