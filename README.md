# Article Screener

**Triagem rápida de artigos científicos a partir de arquivos `.ris`, 100% offline.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/SEU-USUARIO/article-screener/actions/workflows/ci.yml/badge.svg)](https://github.com/SEU-USUARIO/article-screener/actions/workflows/ci.yml)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-lightgrey)](#instalação)

---

## Screenshots

| Triagem com atalhos de teclado | Filtros avançados |
| :---: | :---: |
| ![Tela principal de triagem](docs/screenshots/01-triage-view.png) | ![Filtros avançados](docs/screenshots/02-advanced-filters.png) |

| Tradução offline (EN→PT) lado a lado | Exportação para RIS/CSV |
| :---: | :---: |
| ![Tradução offline](docs/screenshots/03-offline-translation.png) | ![Modal de exportação](docs/screenshots/04-export.png) |

## Por que este projeto existe

Fazer a revisão de literatura de uma pesquisa — triar centenas de artigos
exportados do Rayyan, EndNote, Zotero ou PubMed por título e abstract,
artigo por artigo — é um trabalho repetitivo que ferramentas existentes
resolvem de forma incompleta: o [Rayyan](https://www.rayyan.ai/) é ótimo
para triagem colaborativa mas é uma ferramenta web; o
[ASReview](https://asreview.nl/) é poderoso mas pensado para *active
learning*, não para uma triagem manual rápida com atalhos de teclado e
filtros avançados offline.

O Article Screener nasceu de uma necessidade concreta: triar ~600 artigos
`.ris` para uma pesquisa de iniciação científica (PIBIC/UNICAP) sobre
predição de recaída em esquizofrenia via tecnologias assistivas móveis, sem
depender de conexão constante com a internet, sem mandar dados de pesquisa
pra nenhum serviço de terceiros, e com velocidade de triagem no nível
"tecla pressionada → próximo artigo".

## Features

- **Importação `.ris`** com detecção automática de encoding (UTF-8, UTF-16,
  ISO-8859-1) e tolerância a variações de formatação entre Rayyan, Zotero,
  EndNote e Mendeley
- **Triagem por teclado**: `I`/`E`/`T` para marcar Incluir/Excluir/Talvez,
  setas para navegar, `Ctrl+Z` para desfazer (até 50 níveis, incluindo ações
  em massa como um único passo)
- **Ações em massa**: marcar ou desmarcar todos os artigos visíveis (após
  aplicar filtros) de uma vez, com confirmação
- **Busca booleana** (`AND`/`OR`/`NOT`, parênteses, frases exatas) via
  parser próprio — sem `eval`
- **Filtros avançados**: tipo de estudo (revisão sistemática, ensaio
  clínico, protocolo...), número de participantes, termos obrigatórios por
  campo, status de marcação, idioma do abstract, ordenação
- **Tradução offline EN→PT** do título e abstract via WASM (Mozilla
  Bergamot) — sem API paga, sem depender de internet após o primeiro uso
- **Exportação** para `.ris` ou `.csv`, com escopo configurável
  (Incluídos / Incluídos+Talvez / todos os marcados)
- **Proteção contra perda de trabalho**: avisa antes de importar por cima
  de marcações não exportadas ou fechar o app com trabalho pendente

Veja o [CHANGELOG](CHANGELOG.md) para a lista completa e detalhada.

## Instalação

### Para usuários

Baixe o executável mais recente na página de
[Releases](../../releases):

- **Windows**: `ArticleScreener-X.Y.Z-portable.exe` — portable, não precisa
  instalar nem de permissão de administrador. Dois cliques e abre.
- **Linux**: `ArticleScreener-X.Y.Z-x86_64.AppImage` — dê permissão de
  execução (`chmod +x`) e rode diretamente.

### Para desenvolvedores

Pré-requisitos: [Node.js](https://nodejs.org/) 20+ e npm.

```bash
git clone https://github.com/SEU-USUARIO/article-screener.git
cd article-screener
npm install
npm run dev
```

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para o fluxo completo de
desenvolvimento, testes e build.

## Como usar

1. **Importar**: clique em "Importar .ris" e selecione o arquivo exportado
   do Rayyan (ou outro gerenciador de referências).
2. **Filtrar**: use a busca booleana, o intervalo de ano, termos de
   exclusão, ou abra "Filtros avançados" para refinar por tipo de estudo, N
   de participantes, idioma, etc. — útil pra reduzir o volume antes de
   começar a ler um por um.
3. **Triar**: selecione um artigo na lista e pressione `I`/`E`/`T` para
   marcar Incluir/Excluir/Talvez (avança automaticamente pro próximo). Se o
   abstract estiver em inglês, use o toggle "Traduzido" ou "Lado a lado"
   pra ler em português.
4. **Exportar**: clique em "Exportar", escolha o formato (`.ris` para
   importar de volta em outra ferramenta, `.csv` pra planilha) e o escopo
   (ex: só os Incluídos).

### Atalhos de teclado

| Tecla | Ação |
| :--- | :--- |
| `I` | Marcar como Incluir (avança para o próximo) |
| `E` | Marcar como Excluir (avança para o próximo) |
| `T` | Marcar como Talvez (avança para o próximo) |
| `←` / `↑` | Artigo anterior |
| `→` / `↓` | Próximo artigo |
| `Ctrl+Z` | Desfazer última marcação |

Os atalhos são desativados automaticamente quando o foco está em um campo
de texto, pra não disparar sem querer enquanto você digita um filtro.

## Stack tecnológica

- [Electron](https://www.electronjs.org/) 33 — app desktop multiplataforma
- [React](https://react.dev/) 18 + [TypeScript](https://www.typescriptlang.org/) (strict)
- [Vite](https://vitejs.dev/) 6 — build e dev server
- [Tailwind CSS](https://tailwindcss.com/) 4 — estilização
- [Zustand](https://github.com/pmndrs/zustand) — estado global
- [@tanstack/react-virtual](https://tanstack.com/virtual) — lista virtualizada (performance com centenas de artigos)
- [papaparse](https://www.papaparse.com/) — exportação CSV
- [franc-min](https://github.com/wooorm/franc) — detecção offline de idioma
- [Bergamot Translator](https://github.com/mozilla/bergamot-translator) (via [@mkljczk/bergamot-translator](https://codeberg.org/mkljczk/bergamot-translator)) — tradução offline via WASM
- [Vitest](https://vitest.dev/) — testes unitários

## Contribuindo

Contribuições são bem-vindas! Veja [CONTRIBUTING.md](CONTRIBUTING.md) para
o guia completo (setup, testes, estilo de commits, fluxo de PR). Este
projeto segue o [Código de Conduta](CODE_OF_CONDUCT.md) do Contributor
Covenant.

## Licença

[MIT](LICENSE) © 2026 Gustavo Henrique Mendes Pinheiro

## Agradecimentos

- [Rayyan](https://www.rayyan.ai/) e [ASReview](https://asreview.nl/) —
  ferramentas de triagem de literatura que inspiraram parte do design deste
  projeto, mesmo resolvendo o problema de formas diferentes
- [Mozilla Bergamot](https://github.com/mozilla/bergamot-translator) — o
  motor por trás da tradução offline (é literalmente o mesmo motor do
  Firefox Translations)
- Este projeto foi desenvolvido com assistência de ferramentas de IA
  agêntica ([Antigravity](https://antigravity.google/) para as fases
  iniciais, [Claude Code](https://claude.com/claude-code) para auditoria,
  correções e as fases subsequentes) — registrado aqui de forma honesta,
  já que isso faz parte do processo real de construção do projeto
