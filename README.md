# Article Screener

App desktop para triagem e filtragem rápida de artigos científicos a partir de arquivos `.ris` exportados de plataformas acadêmicas (Rayyan, ASReview, PubMed, Scopus, Web of Science).

Desenvolvido para execução em sessão única sem persistência local, com processamento veloz de coleções de artigos (600+ referências) e interface limpa e focada.

---

## Como Abrir e Executar

O aplicativo é distribuído como um executável portátil independente (**Single Portable .exe**) para Windows 10 e 11 x64. Não requer instalação nem permissões de administrador.

### Localização do Executável:
```
release/ArticleScreener-1.0.0-portable.exe
```

1. Dê dois cliques em `ArticleScreener-1.0.0-portable.exe`.
2. O aplicativo abre diretamente em tela cheia/janela pronta para uso.
3. Não deixa arquivos de instalação nem pastas de DLLs no computador.

---

## Atalhos de Teclado

Projetados para triagem com velocidade máxima sem necessidade de tocar no mouse:

| Tecla / Atalho | Ação |
| :--- | :--- |
| <kbd>I</kbd> | Marcar artigo atual como **Incluir** (avança automaticamente para o próximo) |
| <kbd>E</kbd> | Marcar artigo atual como **Excluir** (avança automaticamente para o próximo) |
| <kbd>T</kbd> | Marcar artigo atual como **Talvez** (avança automaticamente para o próximo) |
| <kbd>→</kbd> ou <kbd>↓</kbd> | Navegar para o **Próximo artigo** na lista visível |
| <kbd>←</kbd> ou <kbd>↑</kbd> | Navegar para o **Artigo anterior** na lista visível |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> | **Desfazer** última marcação (histórico de até 50 níveis) |

> **Nota de foco**: Os atalhos de marcação e navegação são desativados automaticamente caso o cursor esteja posicionado em campos de texto/busca, prevenindo acionamentos acidentais durante a digitação.

---

## Recursos e Funcionalidades

### 1. Importação Nativa (.ris)
- Botão **"Importar .ris"** no cabeçalho dispara diálogo de arquivo nativo.
- Suporta arquivos brutos com detecção automática de encoding:
  - **UTF-8** (com e sem BOM)
  - **UTF-16 LE** e **UTF-16 BE**
  - **ISO-8859-1** (Latin-1) como fallback
- Tratamento de quebras de linha misturadas (CRLF, LF, CR) e abstracts multilinha.

### 2. Busca Booleana Robusta (Shunting-Yard)
- Implementada via algoritmo Shunting-Yard sem `eval` ou `Function`.
- Suporte a operadores: `AND`, `OR`, `NOT` (precedência: NOT > AND > OR).
- Agrupamento por parênteses: `(A OR B) AND C`.
- Frases exatas entre aspas: `"digital phenotyping" AND relapse`.
- Escopo configurável: *Todos os campos*, *Apenas Título*, *Apenas Abstract*, ou *Apenas Palavras-chave*.
- Busca case e accent insensitive (ignora acentos e maiúsculas/minúsculas).
- Debounce de 250ms e aviso visual em caso de sintaxe malformada sem quebrar a interface.

### 3. Filtros Complementares
- **Ano de Publicação**: intervalo De / Até (limites opcionais).
- **Termos de Exclusão**: digite a palavra e pressione <kbd>Enter</kbd> para criar um chip. Qualquer artigo contendo a palavra no título ou resumo é instantaneamente filtrado.
- Botão **"Limpar filtros"** restaura a visão de todos os artigos carregados.

### 4. Contadores em Tempo Real
Exibidos no topo da aplicação:
`Total · Incluídos · Excluídos · Talvez · Não marcados · Visíveis`

### 5. Exportação (RIS & CSV)
- Modal com opções de escopo:
  - *Apenas Incluídos*
  - *Incluídos + Talvez*
  - *Todos marcados*
- **Formato RIS**: UTF-8 sem BOM, quebras de linha CRLF padrão para importação no Rayyan, EndNote, Zotero e Mendeley.
- **Formato CSV**: UTF-8 com BOM (abre diretamente no Microsoft Excel sem corromper acentos), gerado via PapaParse com escaping completo.

### 6. Proteção Anti-Perda de Trabalho
- Alerta antes de fechar a janela se houver marcações não exportadas.
- Alerta antes de importar um novo arquivo caso existam marcações ativas.

---

## Desenvolvimento Local e Build

### Requisitos:
- Node.js 20 LTS
- NPM

### Comandos:
```bash
# Instalar dependências
npm install

# Iniciar ambiente de desenvolvimento
npm run dev

# Executar suite completa de testes unitários (Vitest)
npm run test

# Gerar executável portátil Windows x64
npm run build
```
