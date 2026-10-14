# src/services

Integrações com bibliotecas externas que têm estado próprio e precisam de
inicialização assíncrona — diferente de `src/parsers`, que é só funções
puras.

## `translator.ts`

Tradução offline EN→PT via [Bergamot Translator](https://github.com/mozilla/bergamot-translator)
(motor WASM do Firefox Translations), usando o pacote npm mantido
[`@mkljczk/bergamot-translator`](https://codeberg.org/mkljczk/bergamot-translator).

Exporta o singleton `translatorService` (instância de
`BergamotTranslatorService`) com a API:

- `init(onProgress?)` — baixa/carrega o modelo (~17-22MB, uma vez por
  máquina). Tenta até 3 vezes com backoff exponencial antes de desistir.
- `translate(text)` — traduz um texto; precisa de `init()` bem-sucedido
  antes. Cacheia por texto exato (`Map`), então traduzir a mesma string
  duas vezes nunca aciona o worker de novo.
- `isReady()` / `shouldUseFallback()` — estado pra UI decidir o que
  mostrar; `shouldUseFallback()` fica `true` depois que `init()` esgota
  as tentativas, ou depois de 3 falhas consecutivas de `translate()`.

Também exporta `ElectronCachingBacking` (persiste os arquivos do modelo em
`userData` via IPC — ver `electron/main.ts` — pra não baixar de novo a
cada sessão) e `buildGoogleTranslateUrl()` (o fallback externo quando o
tradutor offline falha repetidamente).

Ver [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) para o raciocínio
completo por trás da integração (por que esse pacote específico, a
pegadinha do registry S3 vs. GCS, como o cache em disco funciona).

### Por que isso é um "service" e não um "parser"

`translator.ts` tem estado mutável (a instância do tradutor, o cache de
traduções, contadores de falha) e depende de APIs assíncronas externas
(rede, Worker, IPC do Electron) — não dá pra testar chamando uma função
pura com uma entrada e conferindo a saída. Os testes em `translator.test.ts`
fazem mock completo da biblioteca `@mkljczk/bergamot-translator` para
isolar a lógica de retry/cache/fallback do comportamento real do WASM.
