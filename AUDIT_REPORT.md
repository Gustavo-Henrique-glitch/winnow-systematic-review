# AUDIT_REPORT.md — Article Screener

Auditoria pessimista do código em `master` (commit `1dff372`), realizada em 2026-10-13.
Metodologia: leitura integral de todo o código-fonte (`src/`, `electron/`), execução da suíte
de testes (`npm test` → **75/75 passando**) e `tsc -b --noEmit` (**0 erros**, modo strict).

**Nota honesta antes dos achados:** o código está em um nível de qualidade bem acima da média
para um projeto de 11 fases construído rapidamente. Vários itens que o roteiro de auditoria
pedia para investigar **já estão corrigidos corretamente** (ex.: atalhos I/E/T não disparam
com foco em input, confirmação antes de importar por cima de marcações, undo com limite,
nenhum `eval`/`new Function`, nenhum `any`, nenhum `console.log`/`TODO` esquecido). Esses itens
estão listados explicitamente como **"Já resolvido"** para que você não gaste tempo neles.
Os problemas reais estão detalhados abaixo por severidade.

---

## CRÍTICO

Nenhum item crítico de segurança ou de perda de dados foi encontrado. Não há `eval()`/`new
Function()`, não há `dangerouslySetInnerHTML`/`innerHTML`, `contextIsolation: true` e
`nodeIntegration: false` estão corretos em `electron/main.ts:17-18`, e os títulos/abstracts são
renderizados via JSX (React escapa por padrão), então não há XSS a partir de conteúdo de RIS malicioso.

---

## ALTO

### A1. Parser RIS exige exatamente 2 espaços antes do `-` — formatos alternativos falham silenciosamente
**Arquivo:** `src/parsers/risParser.ts:48` (`RIS_TAG_PATTERN`) e `risParser.ts:234` (`line.startsWith('TY  - ')`)
O regex `/^([A-Z][A-Z0-9])  - (.*)$/` e o detector de início de registro exigem o formato
"TAG" + **dois espaços** + "-" + espaço. Esse é o formato padrão RIS e é o que o Rayyan exporta
(confirmado em `test-fixtures/sample.ris`), mas exportações de Zotero, EndNote, Mendeley ou
arquivos editados manualmente às vezes usam um único espaço ("TI - valor") ou tabs. Nesses
casos, **nenhum erro é lançado** — o arquivo é silenciosamente interpretado como "0 registros",
e o único feedback ao usuário é o toast genérico "0 artigos carregados" (`Header.tsx:39`), sem
indicar que o formato pode estar incorreto.
**Impacto:** usuário importa um .ris válido (mas com variação de formatação) e não entende por
que a lista ficou vazia — parece bug do app, mas é limitação do parser.
**Sugestão:** relaxar o regex para aceitar 1–2 espaços (`/^([A-Z][A-Z0-9])\s*-\s(.*)$/` com
cautela para não quebrar continuation lines) e emitir um aviso explícito quando
`articles.length === 0` mas o arquivo não estava vazio.

### A2. Quebras de parágrafo do abstract são destruídas na concatenação de linhas de continuação
**Arquivo:** `src/parsers/risParser.ts:67-70`
```ts
} else if (fields.length > 0) {
  fields[fields.length - 1].value += ' ' + line.trim();
}
```
Linhas de continuação (inclusive linhas em branco usadas como separador de parágrafo dentro de
um abstract longo) são sempre unidas com um único espaço. Abstracts estruturados em
"Background/Methods/Results/Conclusions" com quebras de linha no RIS original perdem essa
estrutura e ficam em um único bloco corrido.
**Impacto:** abstracts estruturados (comuns em revisões sistemáticas) ficam mais difíceis de
ler rapidamente durante a triagem — justamente o cenário de uso principal do app.
**Sugestão:** preservar `\n` quando a linha de continuação é vazia (separador de parágrafo) e
usar espaço somente entre linhas não vazias.

### A3. `useArticleStore()` é chamado sem seletor em 8 locais — re-render de toda a árvore a cada mudança de estado
**Arquivos:** `App.tsx:13`, `Header.tsx:9-16`, `FilterSidebar.tsx:7`, `ArticleList.tsx:20`,
`ArticleDetail.tsx:5`, `ExportModal.tsx:18`, `useKeyboardShortcuts.ts:6`, `useFilteredArticles.ts:11`
Nenhum desses call-sites usa a forma `useArticleStore((s) => s.algumCampo)`. Chamar o hook sem
seletor subscreve o componente ao objeto de estado inteiro; como o Zustand `set()` sempre
retorna uma nova referência de objeto (mesmo em merges parciais), **qualquer** mutação de
estado (ex.: digitar na busca booleana, mover o mouse sobre um item) re-renderiza **todos** os
componentes que usam o hook, inclusive os que não leem o campo alterado.
**Impacto:** com 612 artigos e lista virtualizada, isso não quebra a aplicação, mas gera
trabalho de render desnecessário a cada tecla digitada na busca e a cada clique de marcação —
mensurável em máquinas mais lentas e symptomatic de um padrão que vai piorar conforme o app
crescer (Fases M3/M6 vão adicionar mais estado).
**Sugestão:** usar seletores granulares (`useArticleStore((s) => s.filters)`, etc.) nos
call-sites críticos de performance (`ArticleList`, `ArticleDetail`).

### A4. `filterArticles` é recalculado de forma independente em 5 componentes a cada render
**Arquivo:** `src/hooks/useFilteredArticles.ts` chamado em `App.tsx:14`, `Header.tsx:17`,
`ArticleList.tsx:21`, `ArticleDetail.tsx:6`, `FilterSidebar.tsx:8`
Cada chamada tem seu próprio `useMemo` local — não há memoização compartilhada entre
componentes. Isso significa que a varredura completa dos 612 artigos (filtro de ano, termos de
exclusão, avaliação do AST booleano) roda até 5 vezes a cada mudança de `filters`, mesmo que
`FilterSidebar` só precise de `booleanError` (um subproduto barato) e descarte o resultado caro
(`visibleArticles`) sem usar.
**Impacto:** desperdício de CPU proporcional ao número de componentes consumidores; hoje
tolerável (612 itens), mas é a causa raiz que vai se agravar com os filtros avançados da Fase
M3 (detecção heurística de tipo de estudo, extração de N, idioma — todos mais caros que uma
comparação de string).
**Sugestão:** mover o cálculo de `visibleArticles`/`booleanError` para dentro do próprio
Zustand store (um "derived selector" calculado uma vez) ou para um React Context único
consumido pelos componentes, eliminando o recomputo redundante.

### A5. Nenhum CSP definido em `index.html`
**Arquivo:** `index.html`
Não há `<meta http-equiv="Content-Security-Policy">`. O risco prático é baixo hoje (não há
conteúdo remoto carregado, `contextIsolation` + `nodeIntegration: false` já mitigam o vetor
principal), mas é um item padrão do checklist de segurança do Electron e será cobrado em
qualquer auditoria de segurança de terceiros quando o projeto for público no GitHub.
**Sugestão:** adicionar um CSP restritivo, ex.: `default-src 'self'; script-src 'self';
style-src 'self' 'unsafe-inline'` (o `unsafe-inline` em style é necessário por causa do Tailwind
JIT/Vite dev, avaliar se pode ser removido no build de produção).

---

## MÉDIO

### M1. Separador de keywords não cobre vírgula
**Arquivo:** `src/parsers/risParser.ts:170` — `field.value.trim().split(/;\s*|\//)`
Só trata `;` e `/`. Exportações que usam `,` como separador de keywords (comum em alguns
exports de bases indexadoras) ficam com a lista inteira de keywords como um único item.
**Sugestão:** adicionar `,` como separador opcional, com heurística para não quebrar keywords
compostas que legitimamente contenham vírgula (raro, mas existe) — ou expor o separador como
opção quando o usuário notar problema.

### M2. `UR`/DOI: padrão de extração não cobre DOIs com parênteses ou sufixos comuns
**Arquivo:** `src/parsers/risParser.ts:150` — `/(10\.\d{4,}\/[^\s]+)/`
Pode capturar lixo à direita (ex.: `)` de parênteses de markdown, `.` final de frase, `]` de
colchetes) se a URL estiver embutida em texto livre em vez de ser um campo URL puro. Baixo risco
porque `UR` normalmente é só a URL, mas não há teste cobrindo esse caso de borda.

### M3. Extração de ano não cobre "Jan 2024" ou "2024 Jan 15" (mês antes do ano)
**Arquivo:** `src/parsers/risParser.ts:130` — `/^(\d{4})/`
Exige que o ano venha primeiro na string. Formatos onde o mês vem primeiro resultam em
`year: null` silenciosamente — o artigo passa a não ser filtrável por ano, mas nenhum aviso é
dado ao usuário de que "X artigos não têm ano detectado".
**Sugestão:** no mínimo, expor na UI (ex.: contador no header) quantos artigos têm `year: null`,
para o pesquisador saber que o filtro de ano não cobre 100% da base.

### M4. `HistoryEntry.previousSelectedId` é gravado mas nunca lido
**Arquivo:** `src/store/useArticleStore.ts:18,117,159`
O campo é capturado em cada marcação mas o `undo()` (linha 145-161) ignora-o e usa
`lastEntry.articleId` em vez de restaurar a seleção anterior. Não é um bug visível (o
comportamento atual — focar no item que acabou de ser desfeito — é defensável), mas é código
morto que confunde leitura futura e vai complicar a implementação de undo em lote pedida na
Fase M2.

### M5. `clearAll()` existe e tem teste, mas não é chamado por nenhuma UI
**Arquivo:** `src/store/useArticleStore.ts:185-194` (uso: nenhum fora de `useArticleStore.test.ts:152`)
Não há botão "Fechar sessão"/"Começar do zero" na interface. Se o usuário quiser abandonar a
sessão atual sem importar um novo arquivo, não há caminho de UI — só fechando e reabrindo o app.

### M6. Duplicação de lógica "há marcações não exportadas" entre `Header.tsx` e `App.tsx`
**Arquivos:** `Header.tsx:65-91` (`markedCount` via `included+excluded+maybe`) vs.
`App.tsx:22` (`Object.values(marks).filter(Boolean).length`)
Duas implementações independentes do mesmo conceito. Hoje dão o mesmo resultado, mas qualquer
mudança futura em um dos dois (ex.: um novo status) exige lembrar de atualizar os dois lugares.
**Sugestão:** extrair um seletor único `selectMarkedCount(state)` reusado nos dois pontos.

### M7. Nenhum teste de componente/UI — só lógica pura
**Arquivos:** `src/*.test.ts` (75 testes, todos sobre `parsers/`, `utils/`, `store/`, mais o
`e2e.test.ts` que na verdade é um teste de integração de lógica pura, não um E2E de UI real)
Não há React Testing Library nem Playwright/Electron-driver instalados. Os atalhos de teclado
(`useKeyboardShortcuts`), os modais (`ExportModal`, `UnsavedWorkModal`) e a interação de clique
na lista virtualizada não têm nenhuma cobertura automatizada — só foram validados manualmente
(presume-se, pelas mensagens de commit "feat: marking with keyboard shortcuts").
**Impacto:** regressões em fluxos de interação (ex.: o guard de `isInput` nos atalhos) só serão
percebidas manualmente.

### M8. Botão de confirmação de arquivo vazio/malformado não distingue "0 artigos porque arquivo vazio" de "0 artigos porque formato não reconhecido" (ver A1)
Mesma causa raiz do item A1, mas listado aqui como item de UX isolado: o toast
`"${res.articles.length} artigos carregados"` (`Header.tsx:39`) trata "0" como sucesso normal.

### M9. Busca booleana não aceita AND implícito entre termos
**Arquivo:** `src/parsers/booleanParser.ts:157-164`
Dois termos adjacentes sem operador (`relapse schizophrenia`) são tratados como erro
("Operador ausente entre termos"), não como `AND` implícito. É uma decisão de design
defensável (evita ambiguidade), mas diverge da expectativa de quem está acostumado com Google
Scholar/PubMed, onde espaço = AND implícito. Vale documentar isso explicitamente na UI (hoje só
aparece como mensagem de erro, sem explicar a convenção esperada).

### M10. Scroll da lista virtualizada não é explicitamente resetado/preservado ao mudar filtros
**Arquivo:** `src/components/ArticleList.tsx:24-31`
Quando os artigos visíveis mudam (filtro aplicado), a posição de scroll em pixels permanece a
mesma, mas o conteúdo nesses pixels agora é outro — não há `scrollTo(0)` nem preservação por
ID. Na prática o usuário vê a lista "pular" para itens diferentes sem indicação clara.
**Sugestão:** ao mudar os filtros, rolar para o topo (`parentRef.current?.scrollTo(0,0)`), que é
a expectativa mais comum em ferramentas de triagem.

### M11. Branch local chamada `master`, mas convenção do projeto (e do GitHub Actions padrão) é `main`
Puramente administrativo, mas relevante para a Fase M5 (publicação pública) — precisa decidir
entre renomear a branch local ou ajustar os workflows para `master`.

---

## BAIXO

### B1. `sandbox` não está declarado explicitamente em `webPreferences`
**Arquivo:** `electron/main.ts:15-19`
O padrão do Electron 20+ já é `sandbox: true`, então não há vulnerabilidade — mas declarar
explicitamente (`sandbox: true`) documenta a intenção e evita regressão silenciosa se alguém
um dia adicionar `nodeIntegration` sem revisar.

### B2. `package.json` tem `"version": "1.0.0"` mas o app está em fase de desenvolvimento/pesquisa (pré-release)
A Fase M5 pede explicitamente `0.1.0` — hoje está em `1.0.0`, o que sinaliza (incorretamente)
estabilidade de API/formato para quem for consumir releases no GitHub.

### B3. `README.md` já existe e está bom, mas descreve apenas o fluxo de uso — falta a seção "Stack tecnológica", "Build/Dev", "Licença", badges, screenshots pedidos na Fase M5.
Não é um bug, é trabalho pendente da Fase M5 (apenas para registro, já que o item 8 do roteiro
pedia para checar o estado atual).

### B4. `.gitignore` não ignora `*.tsbuildinfo` dentro de `node_modules/.tmp` explicitamente nem cobre `.env`
**Arquivo:** `.gitignore`
Cobre `node_modules/`, `dist/`, `dist-electron/`, `release/`, `.vscode/`, logs e
`*.tsbuildinfo` (na raiz). Não há entrada para `.env`/`.env.local` — hoje irrelevante (não há
segredos no projeto), mas a Fase M5 pede para confirmar isso explicitamente antes de abrir o
repositório.

### B5. Tooltip "Marcado: include/exclude/maybe" em `ArticleList.tsx:89` mostra valores internos em inglês, inconsistente com o resto da UI em PT-BR
**Arquivo:** `src/components/ArticleList.tsx:89` — `title={status ? \`Marcado: ${status}\` : ...}`
Pequeno vazamento de valores internos (`include`/`exclude`/`maybe`) para a interface, que é
100% PT-BR em todo o resto. Relevante também para a Fase M5-e (i18n): esses literais deveriam
vir de um mapa de tradução, não ser interpolados direto.

### B6. `allowScripts` em `package.json:75-78` é config de gerenciador de pacotes (pnpm/bun), não documentada
Não é um problema de segurança em si (apenas confirma scripts de postinstall confiáveis de
`electron` e `esbuild`), mas como o projeto usa `npm` (há `package-lock.json`), esse campo é
inócuo e pode confundir quem não reconhecer a sintaxe — candidato a remover se não fizer efeito
com npm puro.

---

## Resumo do que o roteiro pedia para investigar e **já está correto** (não precisa de correção)

- ✅ Atalhos `I`/`E`/`T` e setas **não** disparam com foco em input/textarea/contentEditable
  (`useKeyboardShortcuts.ts:10-27`).
- ✅ Confirmação de "marcações não exportadas" antes de importar novo arquivo
  (`Header.tsx:94-100`, `UnsavedWorkModal.tsx`) e antes de fechar a janela (`App.tsx:25-47`,
  `electron/main.ts:28-32`).
- ✅ `clearAll()` zera `articles`, `marks`, `selectedId`, `filters`, `undoStack`,
  `hasUnsavedMarks` — tudo (só falta expor na UI, ver M5).
- ✅ Undo com limite de 50 níveis (`MAX_UNDO_LEVELS`), não cresce infinito.
- ✅ Parser booleano é Shunting-Yard real, sem `eval`/`new Function`, com precedência
  NOT > AND > OR corretamente implementada e testada, parênteses aninhados funcionam, frases
  entre aspas funcionam, erros de sintaxe retornam mensagem amigável (não crasham).
- ✅ Case-insensitive e accent-insensitive via NFD + strip de diacríticos
  (`normalizeSearchText`).
- ✅ Encoding: BOM UTF-8, UTF-16 LE/BE com BOM, fallback ISO-8859-1, normalização NFC — tudo
  implementado e testado (`risParser.test.ts:386-432`).
- ✅ Autores: `AU` repetido + `A1`-`A4`, deduplicados.
- ✅ RIS exportado usa CRLF; CSV usa BOM UTF-8 e escapamento via `papaparse` (`quotes: true`),
  cobrindo vírgulas/aspas/quebras de linha no abstract.
- ✅ IPC: `contextIsolation: true`, `nodeIntegration: false`, handlers validam `canceled`/erros
  de leitura (permissão negada, arquivo corrompido) com try/catch e retorno de mensagem — não
  crasha o processo principal.
- ✅ DOI aberto via `shell.openExternal` (IPC dedicado, valida prefixo `http(s)://`), não via
  `<a href>` direto (`ArticleDetail.tsx:11-19`, `electron/main.ts:114-120`).
- ✅ Nenhum `any` explícito, nenhum `console.log`, nenhum `TODO`/`FIXME` pendente no código de
  produção; `tsc -b --noEmit` limpo em modo `strict`.
- ✅ Componentes de tamanho razoável (maior tem ~200 linhas), sem god-components.

---

## Próximos passos

Aguardando sua confirmação de quais itens corrigir antes de iniciar a Fase M1. Minha sugestão
de prioridade, se for útil: **A1, A5, A3/A4** (essas duas últimas porque a Fase M3 vai
adicionar filtros mais caros computacionalmente e vai expor o problema de recomputação
redundante ainda mais) são as que eu recomendaria resolver antes de empilhar novas features.
