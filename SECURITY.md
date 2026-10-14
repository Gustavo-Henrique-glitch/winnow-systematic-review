# Política de Segurança

## Versões suportadas

O Article Screener está em desenvolvimento inicial (pré-1.0). Apenas a
versão mais recente publicada recebe correções de segurança.

| Versão  | Suportada          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Reportando uma vulnerabilidade

Se você encontrar uma vulnerabilidade de segurança (por exemplo, execução de
código arbitrário via um arquivo `.ris` malformado, um bypass da
Content-Security-Policy, ou uso indevido das APIs expostas via
`contextBridge`), por favor **não abra uma issue pública**.

Em vez disso, reporte de forma privada usando a aba **"Security" → "Report a
vulnerability"** deste repositório no GitHub (Security Advisories), ou entre
em contato diretamente com o mantenedor pelo perfil do GitHub.

Inclua, se possível:

- Descrição da vulnerabilidade e impacto potencial
- Passos para reproduzir (um arquivo `.ris` de exemplo, se aplicável)
- Versão do app e sistema operacional

Você pode esperar uma resposta inicial em até alguns dias. Como este é um
projeto mantido por uma pessoa em paralelo a outras atividades acadêmicas, não
há um SLA formal, mas vulnerabilidades reais serão tratadas com prioridade.

## Escopo

Este é um aplicativo desktop que roda localmente, sem servidor backend
próprio. As superfícies de risco mais relevantes são:

- Parsing de arquivos `.ris` (entrada não confiável)
- A ponte `contextBridge` entre o processo renderer e o processo main do
  Electron
- A Content-Security-Policy do build de produção
- Download de modelos de tradução offline (Bergamot) de origens externas

Problemas de segurança em dependências de terceiros devem ser reportados
diretamente ao projeto correspondente, mas sinalize aqui também se afetar
este app de forma concreta.
