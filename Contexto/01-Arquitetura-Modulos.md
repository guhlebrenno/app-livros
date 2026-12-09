---
tags:
  - meu-acervo
  - arquitetura
  - es-modules
tipo: arquitetura
atualizado: 2026-11-30
---

# Arquitetura Modular (`public/js/`)

Voltar para [[00-Visao-Geral-Meu-Acervo]].

A aplicação foi organizada em camadas unidirecionais para evitar dependências circulares. Quando um módulo de nível mais baixo precisa acionar uma função da interface, ele usa o registro `appHooks` (definido em `core/state.js` e conectado em `main.js`).

## Camadas e Módulos (28 arquivos)

### 1. `core/` — Base sem dependências externas
- `constants.js` — Chaves de `localStorage`, taxonomia padrão (locais, estantes, formatos, posses) e sinônimos.
- `state.js` — Estado global centralizado (`state`) e objeto `appHooks`.
- `utils.js` — Escape HTML/JS (`escapeHtml`, `escapeAttrJs`), datas, badges de status, storage seguro e toasts.
- `series-utils.js` — Normalização e gestão de múltiplas séries por livro.

### 2. `storage/` — Persistência Offline-First
- `covers-db.js` — IndexedDB exclusivo para capas, compressão WebP/JPEG e cache em memória.
- `vault-local.js` — Cofre local (`localStorage` + IndexedDB `MeuAcervoOfflineDB`), perfis/visitante e snapshots.

### 3. `services/` — Integrações e APIs
- `firebase-auth.js` — Autenticação Firebase (Google OAuth + e-mail/senha), gestão de cofres e token do Drive.
- `firebase-cloud.js` — Cloud Firestore (CRUD de livros e configurações) e sala de sincronização por código.
- `google-drive.js` — Importação/exportação na pasta `"Meu Acervo"` do Google Drive.
- `book-search.js` — Pesquisa multi-fonte (BrasilAPI, Google Books, Open Library) e scanner de código de barras ISBN (ZXing).

### 4. `features/` — Funcionalidades da Aplicação
- `library-view.js` — Estante principal, abas, filtros rápidos, card "Relembrar Trechos" e edição em lote.
- `filters-taxonomy.js` — Painel de filtros avançados, atalhos salvos e gerenciador de taxonomia.
- `series-view.js` — Visualização de séries, volumes, boxes e ordem de leitura.
- `book-form.js` — Cadastro/edição de livros, upload/busca de capas e detecção de duplicidade.
- `book-detail.js` — Ficha detalhada (Resumo, Diário, Leituras), progresso rápido e exclusão.
- `journal.js` — Diário de leitura global (busca, filtros por tipo/`#tag`, compositor rápido).
- `stats.js` — Estatísticas (livros e páginas por ano, trimestre e mês).
- `import-parsers.js` — Parsers puros de TSV (LibraryThing), CSV (Goodreads) e clippings do Kindle.
- `import-ui.js` — Interface de importação, mapeamento de categorias e editor pré-importação.
- `export-backup.js` — Exportação em `.md`, `.txt`, `.csv`, `.json` e restauração de backup.
- `diagnostics.js` — Tema escuro, banner offline/online e suíte de testes de integridade do sistema.

### 5. `ui/modals/` — Templates HTML dos Modais
- `modals-books.js` — Escolha inicial, ficha detalhada, formulário, pesquisa online, seletor de capa e progresso rápido.
- `modals-import-drive.js` — Importação LibraryThing/Goodreads/Kindle e navegador do Google Drive.
- `modals-filters-series.js` — Filtros, atalhos, taxonomia, edição em lote, séries e confirmação de exclusão.
- `modals-account-backup.js` — Conta, nuvem, preferências, backup e diagnóstico.

### 6. `main.js` — Ponto de Entrada
1. Monta todos os templates de modais dentro de `#modalsRoot`.
2. Conecta os métodos no objeto `appHooks`.
3. Expõe os handlers usados em eventos inline (`onclick`, `onchange`, etc.) no objeto `window`.
4. Executa o boot offline-first (carrega estado local, renderiza estante, hidrata capas do IndexedDB, inicia sync na nuvem e registra `sw.js`).
