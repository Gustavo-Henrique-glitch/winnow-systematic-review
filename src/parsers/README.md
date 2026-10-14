# src/parsers

Lógica pura de parsing e detecção heurística — sem React, sem Electron,
sem efeitos colaterais. Cada arquivo é testável isoladamente e tem seu
próprio `*.test.ts` ao lado.

## `risParser.ts`

Transforma o conteúdo bruto de um arquivo `.ris` (como `ArrayBuffer` ou
`string`) em `Article[]`. Lida com:

- Detecção de encoding (UTF-8 com/sem BOM, UTF-16 LE/BE, fallback
  ISO-8859-1) e normalização Unicode (NFC)
- Tags com 1 ou 2 espaços ou tab antes do `-` (tolerância a variações entre
  Rayyan/Zotero/EndNote/Mendeley — ver `RIS_TAG_PATTERN`)
- Continuation lines (linhas de um campo multi-linha), preservando quebras
  de parágrafo quando a linha de continuação está em branco
- Extração de ano tolerante a formatos "mês primeiro" (`extractYear`)
- Deduplicação de autores (`AU`/`A1`-`A4`) e keywords (`KW`/`DE`)

Ponto de entrada principal: `parseRisBuffer(buffer)` /
`parseRisString(content)`.

## `booleanParser.ts`

Parser de expressões booleanas (`AND`/`OR`/`NOT`, parênteses, frases entre
aspas) via **Shunting-Yard** — sem `eval`/`new Function` em nenhum momento.
Fluxo: `tokenizeQuery` → `parseTokensToAst` → `evaluateAst` contra um texto
normalizado (`normalizeSearchText`, que aplica NFD + remove diacríticos +
lowercase, pra busca case/accent-insensitive).

Ver [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md) para uma
explicação de como o algoritmo Shunting-Yard é aplicado aqui.

## `studyTypeDetector.ts`

Classificação heurística de tipo de estudo (revisão sistemática, revisão
narrativa, protocolo, ensaio clínico, empírico primário) por casamento de
palavras-chave com limite de palavra (`\b`) no título+abstract. Categorias
não são mutuamente exclusivas — um artigo pode ser ao mesmo tempo
"protocolo" e "ensaio clínico".

## `participantsExtractor.ts`

Extrai um tamanho de amostra (N) do texto do abstract via uma lista
ordenada de padrões regex (`n = 120`, `N=85`, `120 participants`, etc.).
Retorna `null` — não `0` — quando nenhum padrão casa, para que o filtro
correspondente trate "não detectado" como "não exclui", nunca como "N=0".

## `languageDetector.ts`

Classifica o idioma do título+abstract em `en` / `pt` / `other` via
[`franc-min`](https://github.com/wooorm/franc) (detecção por trigramas,
100% offline). Mantém um cache em `WeakMap` por objeto `Article`, já que
essa é a heurística mais cara das implementadas aqui (ver o commit que a
introduziu para o raciocínio completo de performance).
