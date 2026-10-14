# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [0.1.0] — 2026-10-13

Primeira versão pública. Desenvolvido para apoiar uma revisão de literatura
de iniciação científica (PIBIC/UNICAP) sobre predição de recaída em
esquizofrenia via tecnologias assistivas móveis.

### Importação

- Parser de arquivos `.ris` com detecção automática de encoding (UTF-8 com/
  sem BOM, UTF-16 LE/BE, fallback ISO-8859-1) e normalização Unicode (NFC)
- Tolerante a variações de formatação entre ferramentas (Rayyan, Zotero,
  EndNote, Mendeley) — aceita 1 ou 2 espaços, ou tab, antes do separador `-`
- Extrai título, autores (`AU`/`A1`-`A4`, deduplicados), ano (incluindo
  formatos "mês primeiro" como "Jan 2024"), DOI (`DO`/`DI`, ou extraído de
  `UR`), periódico, palavras-chave e abstract — preservando quebras de
  parágrafo em abstracts estruturados
- Aviso explícito quando um arquivo não vazio não gera nenhum registro
  reconhecido, em vez de uma mensagem genérica de "0 artigos"

### Triagem

- Marcação de artigos como Incluir / Excluir / Talvez, com atalhos de teclado
  (`I` / `E` / `T`) e navegação (`←`/`→`) — desativados automaticamente
  quando o foco está em um campo de texto
- Undo (`Ctrl+Z`) com histórico de até 50 níveis, suportando desfazer uma
  ação em massa inteira como um único passo
- Ações em massa: "Incluir/Excluir/Talvez/Desmarcar visíveis" (respeitando
  os filtros ativos) e "Desmarcar TODOS" (com confirmação dupla), cada uma
  com modal de confirmação mostrando a contagem exata afetada
- Botão "Nova sessão" para reiniciar a triagem do zero, com confirmação

### Filtros

- Busca booleana (AND/OR/NOT, parênteses, frases exatas entre aspas) via
  parser shunting-yard próprio — sem `eval`/`new Function` — com
  precedência NOT > AND > OR, normalização de acentos e case-insensitive
- Filtro por ano de publicação (intervalo) e termos de exclusão
- Filtros avançados (seção colapsável):
  - Tipo de estudo (revisão sistemática, revisão narrativa, estudo
    empírico primário, protocolo de estudo, ensaio clínico) via detecção
    heurística de palavras-chave no título/abstract
  - N de participantes (mín/máx), extraído heuristicamente do abstract
    ("n = 120", "120 participantes", etc.) — artigos sem N detectável
    nunca são excluídos por falta de dado
  - Lista de termos obrigatórios (whitelist) em um campo específico
    (título/abstract/palavras-chave)
  - Status de marcação (Incluídos/Excluídos/Talvez/Não marcados)
  - Idioma do abstract (Todos/Inglês/Português/Outro), via detecção
    offline por trigramas (`franc-min`)
  - Ordenação (ordem original do arquivo, título A-Z/Z-A, ano
    crescente/decrescente)

### Tradução offline (EN→PT)

- Tradução de título e abstract 100% offline via
  [Bergamot Translator](https://github.com/mozilla/bergamot-translator)
  (WASM), sem depender de API paga ou conexão permanente com a internet
- Modelo (~22MB) baixado sob demanda na primeira tradução e cacheado em
  disco (não baixa de novo a cada sessão)
- Três modos de visualização do abstract: Original / Traduzido / Lado a
  lado (com scroll sincronizado); toggle de tradução independente para o
  título
- Retry automático com backoff exponencial na inicialização; após falhas
  repetidas, oferece um botão de fallback para abrir a tradução no Google
  Translate externamente

### Exportação

- Exportação para `.ris` (CRLF, reconstrução correta de parágrafos do
  abstract) ou `.csv` (BOM UTF-8, escapamento via `papaparse`)
- Escopo configurável (apenas Incluídos / Incluídos + Talvez / todos os
  marcados) e nome de arquivo sugerido com base no arquivo original

### Proteção de dados

- Aviso antes de importar um novo arquivo ou fechar o app com marcações
  não exportadas, com opção de exportar antes de prosseguir

### Segurança e desempenho

- Content-Security-Policy restritiva no build de produção
- `contextIsolation` habilitado, `nodeIntegration` desabilitado, toda
  comunicação entre processos via `contextBridge`
- Lista de artigos virtualizada (`@tanstack/react-virtual`) para lidar com
  centenas de registros sem perda de desempenho
- Seletores granulares do Zustand e cálculo de filtros compartilhado entre
  componentes, evitando recomputação redundante
