---
tags:
  - meu-acervo
  - projeto
  - indice
tipo: visao-geral
atualizado: 2026-11-30
---

# Meu Acervo — Visão Geral do Projeto

Aplicativo PWA **offline-first** de gerenciamento de biblioteca pessoal e diário de leitura, sem frameworks externos (ES Modules nativos, Tailwind CSS via CDN, Lucide Icons, ZXing e Firebase opcional para nuvem).

## Notas Relacionadas (Obsidian)
- [[01-Arquitetura-Modulos]] — Estrutura das pastas, camadas, `appHooks` e handlers no `window`
- [[02-Historico-Modularizacao]] — Registro da separação do monolito, verificações e próximos passos

## Estrutura de Pastas do Workspace
- `public/` — Código-fonte em produção servido como PWA:
  - `public/index.html` — Casca HTML estrutural (carrega `js/main.js` como `type="module"`)
  - `public/css/styles.css` — Estilos offline e Dark Mode
  - `public/sw.js` — Service Worker (estratégia network-first com fallback de cache para todos os módulos)
  - `public/manifest.json` — Manifesto PWA
  - `public/js/` — Lógica JavaScript dividida em 28 módulos ES
- `legacy/` — Backups de segurança preservados para evitar regressões:
  - `index-antes-modularizacao-2026-11-26.html`
  - `sw-antes-modularizacao-2026-11-26.js`
- `Contexto/` — Documentação viva e registros do projeto pensados para consulta e futura integração com o Obsidian.

## Como Executar Localmente
Por usar **ES Modules nativos** (`<script type="module">`), o navegador exige um servidor HTTP local (não funciona abrindo via `file://`):
- Via Node.js ou servidor estático apontando para a pasta `public/` (ex.: `http://localhost:3000`).
