# Contribuindo com o Article Screener

Obrigado pelo interesse em contribuir! Este é um projeto pequeno, feito
inicialmente para uma pesquisa de iniciação científica, mas contribuições são
bem-vindas.

## Configurando o ambiente de desenvolvimento

Pré-requisitos: [Node.js](https://nodejs.org/) 20+ e npm.

```bash
git clone https://github.com/SEU-USUARIO/article-screener.git
cd article-screener
npm install
npm run dev
```

`npm run dev` sobe o Vite em modo desenvolvimento e abre a janela do Electron
automaticamente, com hot-reload do React.

## Rodando os testes

```bash
npm test          # roda a suíte uma vez
npm run test:watch  # modo watch
```

Antes de abrir um PR, confirme que:

```bash
npx tsc -b --noEmit   # typecheck limpo (TypeScript strict)
npm test               # todos os testes passando
```

Toda função de lógica (parsers, filtros, heurísticas de detecção, extração)
deve ter testes unitários cobrindo o caso feliz e os casos de borda óbvios.
Para mudanças de UI, se possível descreva como você testou manualmente na
descrição do PR — ainda não há testes automatizados de componente neste
projeto (veja `AUDIT_REPORT.md`, item M7, se quiser ajudar a mudar isso).

## Build local

```bash
npm run build:renderer   # só o bundle do Vite (renderer + main + preload)
npm run build            # build completo + empacota o .exe portable Windows
```

O executável gerado fica em `release/`.

## Estilo de commits

Usamos [commits semânticos](https://www.conventionalcommits.org/) com
prefixos em inglês:

- `feat:` nova funcionalidade
- `fix:` correção de bug
- `refactor:` mudança de código sem alterar comportamento observável
- `perf:` melhoria de performance
- `docs:` documentação apenas
- `test:` adição ou ajuste de testes
- `chore:` manutenção (dependências, configuração, etc.)
- `ci:` mudanças em workflows de CI/CD

Mensagens de commit devem explicar o *porquê*, não só o *o quê* — o diff já
mostra o que mudou.

## Abrindo um Pull Request

1. Dê fork no repositório e crie uma branch a partir de `main`
   (`git checkout -b minha-mudanca`).
2. Faça suas alterações, com commits semânticos.
3. Garanta que `npx tsc -b --noEmit` e `npm test` passam.
4. Abra o PR contra `main`, preenchendo o template — descreva o que mudou e
   por quê, e como você testou.
5. O workflow de CI (`.github/workflows/ci.yml`) vai rodar automaticamente em
   push/PR.

Para mudanças grandes ou que alterem comportamento de forma significativa,
prefira abrir uma issue antes para alinhar a abordagem.

## Reportando bugs

Abra uma [issue](../../issues/new/choose) usando o template de bug report.
Inclua: versão do app, sistema operacional, passos para reproduzir, e o que
você esperava vs. o que aconteceu. Se envolver um arquivo `.ris` específico,
um trecho mínimo reproduzindo o problema ajuda bastante (sem dados sensíveis
de pesquisa, claro).

## Código de Conduta

Este projeto segue o [Código de Conduta](CODE_OF_CONDUCT.md) do Contributor
Covenant. Ao participar, espera-se que você mantenha esse padrão.
