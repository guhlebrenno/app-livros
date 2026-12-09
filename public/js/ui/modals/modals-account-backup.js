/**
 * Template HTML do modal de Conta Google, Nuvem, Preferências, Exportação, Backup e Diagnóstico.
 */

export function getAccountBackupModalHtml() {
  return `
  <!-- =====================================================================
       MODAL: CONTA GOOGLE, NUVEM, PREFERÊNCIAS & BACKUP / EXPORTAÇÃO LIMPA
       ===================================================================== -->
  <div id="backupSyncModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h2 class="font-serif font-bold text-base text-gr-brown">Conta, Google Drive &amp; Backup</h2>
          <p class="text-[11px] text-gr-muted">Perfil, sincronização na nuvem e exportação para o Drive</p>
        </div>
        <button type="button" onclick="closeBackupSyncModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-4 text-xs">
        <!-- Bloco 1: Conta Google -->
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div id="accountAvatarBox" class="w-10 h-10 rounded-full bg-gr-brown text-white border border-gr-border flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                <i data-lucide="user" class="w-5 h-5"></i>
              </div>
              <div class="min-w-0">
                <div id="accountDisplayName" class="font-bold text-sm text-gr-brown truncate">Modo Visitante</div>
                <div id="accountDisplayEmail" class="text-[11px] text-gr-muted truncate">Entre com Google para sincronizar na nuvem</div>
              </div>
            </div>
            <span id="cloudIndicatorBadge" class="shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800">Local</span>
          </div>

          <div id="sessionUidDisplay" class="text-[10px] text-gr-muted font-mono truncate"></div>
          <div id="googleAuthHint" class="hidden bg-amber-50 border border-amber-200 text-amber-900 text-[11px] p-2.5 rounded-xl leading-relaxed"></div>

          <div id="visitorBooksImportBanner" class="hidden bg-teal-50/90 border border-gr-teal/30 text-gr-brown text-[11px] p-3 rounded-xl space-y-2">
            <div id="visitorBooksImportText" class="font-medium leading-relaxed"></div>
            <div class="flex gap-2">
              <button type="button" onclick="importVisitorBooksIntoCurrentAccount()" class="flex-1 py-1.5 px-2.5 rounded-lg bg-gr-teal text-white font-bold text-[11px]">Importar para esta conta</button>
              <button type="button" onclick="dismissVisitorBooksImportBanner()" class="px-2.5 py-1.5 rounded-lg bg-white border border-gr-border text-gr-muted font-semibold text-[11px]">Manter vazia</button>
            </div>
          </div>

          <div id="googleSignedOutActions" class="space-y-2.5">
            <button type="button" id="btnGoogleOAuthMain" onclick="linkGoogleAccount()" class="w-full py-2.5 px-3.5 rounded-xl bg-white hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition">
              <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
              </svg>
              <span>Entrar com Google</span>
            </button>

            <div id="directAccountSignInForm" class="bg-white p-3 rounded-xl border border-gr-border space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-gr-brown text-[11px]">Conta por E-mail &amp; Senha (Nuvem)</span>
                <div class="flex bg-gr-bg p-0.5 rounded-lg border border-gr-border text-[10px]">
                  <button type="button" onclick="setEmailAuthMode('login')" id="btnEmailModeLogin" class="px-2 py-0.5 rounded-md bg-gr-brown text-white font-bold transition">Entrar</button>
                  <button type="button" onclick="setEmailAuthMode('register')" id="btnEmailModeRegister" class="px-2 py-0.5 rounded-md text-gr-brown font-semibold transition">Criar Conta</button>
                </div>
              </div>

              <div id="directAccountValidationMsg" class="hidden bg-red-50 border border-red-200 text-red-800 text-[11px] px-2.5 py-1.5 rounded-xl font-medium"></div>

              <div>
                <input type="text" id="directAccountNameInput" placeholder="Seu nome completo *" autocomplete="name" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
              </div>
              <div>
                <input type="email" id="directAccountEmailInput" placeholder="seuemail@gmail.com *" autocomplete="email" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
              </div>
              <div class="flex gap-1.5">
                <input type="password" id="directAccountPasswordInput" placeholder="Senha (mín. 6 caracteres) *" autocomplete="current-password" onkeydown="if(event.key==='Enter'){event.preventDefault();signInWithDirectAccount();}" class="flex-1 bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
                <button type="button" id="btnDirectAccountSubmit" onclick="signInWithDirectAccount()" class="bg-gr-teal hover:bg-gr-tealHover text-white font-bold px-3.5 py-2 rounded-xl shrink-0">Entrar</button>
              </div>
              <p class="text-[10px] text-gr-muted leading-relaxed">Cada conta possui um acervo exclusivo e sincroniza automaticamente na nuvem entre celular e computador.</p>
            </div>
          </div>

          <div id="googleSignedInActions" class="hidden space-y-2">
            <div class="flex gap-2">
              <button type="button" onclick="switchGoogleAccount()" class="flex-1 py-2 rounded-xl bg-white border border-gr-border text-gr-brown font-bold text-[11px]">Trocar conta</button>
              <button type="button" onclick="signOutUserAccount()" class="px-3.5 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold text-[11px]">Sair</button>
            </div>
            <div class="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-gr-border text-[11px]">
              <span class="text-gr-muted flex items-center gap-1.5">
                <i data-lucide="hard-drive" class="w-3.5 h-3.5 text-gr-teal"></i>
                <span id="driveConnectionStatusLabel">Google Drive (pasta Meu Acervo)</span>
              </span>
              <button type="button" onclick="authorizeGoogleDriveAccess(true)" class="text-gr-teal font-bold underline shrink-0 ml-2">Conectar Drive</button>
            </div>
          </div>

          <div id="deviceVaultsBox" class="hidden pt-2 border-t border-gr-border space-y-1.5">
            <span class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted">Acervos salvos neste dispositivo</span>
            <div id="deviceVaultsList" class="space-y-1.5"></div>
          </div>

          <details class="pt-1">
            <summary class="text-[11px] font-semibold text-gr-teal cursor-pointer">Configurar Projeto Firebase Próprio (Opcional)</summary>
            <div class="mt-2 space-y-2">
              <textarea id="firebaseConfigInput" rows="3" placeholder='Cole aqui seu objeto firebaseConfig ({ apiKey: "...", authDomain: "...", projectId: "..." })' class="w-full bg-white rounded-xl border border-gr-border p-2 text-[11px] font-mono"></textarea>
              <div class="flex gap-2">
                <button type="button" onclick="saveCustomFirebaseConfig()" class="flex-1 py-2 rounded-xl bg-gr-teal text-white font-bold text-[11px]">Conectar Firebase</button>
                <button type="button" onclick="clearCustomFirebaseConfig()" class="px-3 py-2 rounded-xl border border-gr-border text-[11px] font-semibold">Limpar</button>
              </div>
            </div>
          </details>
        </div>

        <!-- Bloco 2: Sincronização Rápida por Código -->
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="font-bold text-gr-brown">Código de Sincronização Entre Aparelhos</span>
            <span id="syncRoomStatusBadge" class="text-[10px] font-bold text-gr-muted">Desconectado</span>
          </div>

          <div id="syncRoomDisconnectedBox" class="space-y-2">
            <div class="flex gap-1.5">
              <input type="text" id="syncCodeInput" placeholder="Ex: LIVROS-A8K2" class="flex-1 bg-white rounded-xl border border-gr-border px-3 py-2 text-xs uppercase font-mono" />
              <button type="button" onclick="connectSyncRoomFromInput()" class="bg-gr-brown text-white font-bold px-3 py-2 rounded-xl">Conectar</button>
            </div>
            <button type="button" onclick="generateAndConnectSyncRoom()" class="w-full py-2 rounded-xl bg-teal-50 text-gr-teal border border-gr-teal/30 font-bold text-[11px]">Gerar Novo Código de Sincronização</button>
          </div>

          <div id="syncRoomConnectedBox" class="hidden space-y-2">
            <div class="bg-white p-2.5 rounded-xl border border-gr-border flex items-center justify-between">
              <span id="activeSyncCodeLabel" class="font-mono font-bold text-sm text-gr-teal"></span>
              <div class="flex gap-1.5">
                <button type="button" onclick="copySyncCodeToClipboard()" class="px-2.5 py-1 rounded-lg bg-gr-bg border border-gr-border font-bold text-[11px]">Copiar</button>
                <button type="button" onclick="disconnectSyncRoom()" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold text-[11px]">Desconectar</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Bloco 3: Preferências Gerais & Revisão de Citações -->
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-2.5">
          <span class="font-bold text-gr-brown block">Preferências Gerais</span>
          <div class="flex items-center justify-between">
            <span class="text-gr-muted">Janela padrão de previsão:</span>
            <select id="globalForecastWindowSelect" onchange="setGlobalForecastWindow(this.value)" class="bg-white border border-gr-border rounded-xl px-2.5 py-1.5 text-xs font-bold text-gr-brown">
              <option value="3m">Últimos 3 meses</option>
              <option value="6m">Últimos 6 meses</option>
              <option value="1y">Último 1 ano</option>
              <option value="all">Todo o histórico</option>
            </select>
          </div>
          <div class="flex items-center justify-between pt-1">
            <span class="text-gr-muted">Card "Relembrar Trechos" na Estante:</span>
            <button type="button" id="btnToggleRecallSetting" onclick="toggleRecallCardEnabled()" class="px-3 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-gr-teal border border-gr-teal/30">Ativo</button>
          </div>
          <div class="pt-1">
            <button type="button" onclick="closeBackupSyncModal(); openTaxonomyManagerModal();" class="w-full py-2 rounded-xl bg-white border border-gr-border font-bold text-gr-brown">
              Gerenciar Locais, Categorias, Formatos e Posses
            </button>
          </div>
        </div>

        <!-- Bloco 4: Exportação Limpa & Backup Técnico -->
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-3">
          <div class="space-y-2.5">
            <div>
              <span class="font-bold text-gr-brown block">Exportação Limpa (Arquivo Pessoal)</span>
              <p class="text-[11px] text-gr-muted">Baixe no aparelho ou envie direto para a pasta <strong>Meu Acervo</strong> no Google Drive</p>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-bold text-gr-muted mb-1">Organizar por</label>
                <select id="readableExportGroupSelect" class="w-full bg-white border border-gr-border rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gr-brown">
                  <option value="book">Por Livro</option>
                  <option value="author">Por Autor</option>
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-bold text-gr-muted mb-1">Quais livros incluir</label>
                <select id="readableExportScopeSelect" class="w-full bg-white border border-gr-border rounded-xl px-2.5 py-1.5 text-xs font-semibold text-gr-brown">
                  <option value="all">Todo o acervo</option>
                  <option value="filtered">Filtro atual da estante</option>
                  <option value="read">Apenas livros lidos</option>
                  <option value="with-notes">Com citações / notas</option>
                </select>
              </div>
            </div>

            <div class="flex flex-wrap gap-2 text-[11px] text-gr-brown">
              <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="expIncReadings" checked class="rounded text-gr-teal" /> <span>Avaliações e datas</span></label>
              <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="expIncSynopsis" checked class="rounded text-gr-teal" /> <span>Sinopse</span></label>
              <label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="expIncJournal" checked class="rounded text-gr-teal" /> <span>Citações e notas</span></label>
            </div>

            <div class="grid grid-cols-3 gap-1.5">
              <button type="button" onclick="exportReadableMarkdown()" class="py-2 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold text-[11px]">Markdown (.md)</button>
              <button type="button" onclick="exportReadableText()" class="py-2 rounded-xl bg-white border border-gr-border text-gr-brown font-bold text-[11px]">Texto (.txt)</button>
              <button type="button" onclick="exportBackupCSV()" class="py-2 rounded-xl bg-white border border-gr-border text-gr-brown font-bold text-[11px]">Planilha (.csv)</button>
            </div>

            <div class="bg-teal-50/75 border border-gr-teal/25 rounded-xl p-2.5 space-y-1.5">
              <div class="text-[10px] font-bold text-gr-teal flex items-center gap-1">
                <i data-lucide="hard-drive" class="w-3.5 h-3.5"></i>
                <span>Salvar na pasta Meu Acervo (Google Drive):</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <button type="button" onclick="exportToGoogleDrive('md')" class="py-1.5 rounded-lg bg-white hover:bg-gr-tag border border-gr-teal/30 text-gr-teal font-bold text-[11px]">Drive (.md)</button>
                <button type="button" onclick="exportToGoogleDrive('txt')" class="py-1.5 rounded-lg bg-white hover:bg-gr-tag border border-gr-teal/30 text-gr-teal font-bold text-[11px]">Drive (.txt)</button>
                <button type="button" onclick="exportToGoogleDrive('csv')" class="py-1.5 rounded-lg bg-white hover:bg-gr-tag border border-gr-teal/30 text-gr-teal font-bold text-[11px]">Drive (.csv)</button>
              </div>
            </div>

            <button type="button" onclick="copyReadableMarkdownToClipboard()" class="w-full py-2 rounded-xl bg-white border border-gr-border text-gr-teal font-bold text-[11px]">Copiar Resumo em Markdown</button>
          </div>

          <div class="pt-2.5 border-t border-gr-border space-y-2.5">
            <span class="font-bold text-gr-brown block">Backup Técnico Completo (Restaurável)</span>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="exportBackupJSON()" class="py-2 rounded-xl bg-gr-brown text-white font-bold">Baixar Backup (.json)</button>
              <button type="button" onclick="copyBackupJSONToClipboard()" class="py-2 rounded-xl bg-white border border-gr-border text-gr-brown font-bold">Copiar JSON</button>
            </div>
            <button type="button" onclick="exportToGoogleDrive('json')" class="w-full py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-xs flex items-center justify-center gap-1.5">
              <i data-lucide="hard-drive" class="w-4 h-4"></i>
              <span>Salvar Backup (.json) na pasta Meu Acervo</span>
            </button>

            <div id="driveExportAlertBanner" class="hidden bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2 text-[11px] text-amber-900"></div>

            <div id="driveExportSuccessBanner" class="hidden bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-[11px]">
              <span id="driveExportSuccessText" class="text-emerald-900 font-semibold truncate"></span>
              <a id="driveExportSuccessLink" href="https://drive.google.com" target="_blank" rel="noopener noreferrer" class="shrink-0 px-2.5 py-1 rounded-lg bg-gr-teal text-white font-bold">Abrir Drive</a>
            </div>

            <div class="pt-1 space-y-1.5">
              <label class="block text-[11px] font-semibold text-gr-muted">Restaurar backup (.json):</label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <label class="py-2 px-3 rounded-xl bg-white hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer">
                  <i data-lucide="folder-open" class="w-3.5 h-3.5"></i>
                  <span>Arquivos do Celular</span>
                  <input type="file" id="restoreBackupJsonInput" accept=".json,application/json,text/plain,application/octet-stream,text/*" onchange="handleRestoreBackupJSON(event)" class="hidden" />
                </label>
                <button type="button" onclick="openGoogleDrivePicker('backup-json')" class="py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-[11px] flex items-center justify-center gap-1.5">
                  <i data-lucide="hard-drive" class="w-3.5 h-3.5"></i>
                  <span>Pasta Meu Acervo (Drive)</span>
                </button>
              </div>
            </div>

            <details class="pt-1">
              <summary class="text-[11px] font-semibold text-gr-muted cursor-pointer">Ou colar texto JSON de backup</summary>
              <div class="mt-2 space-y-1.5">
                <textarea id="pasteBackupJsonInput" rows="2" placeholder="Cole aqui o conteúdo JSON copiado..." class="w-full bg-white rounded-xl border border-gr-border p-2 text-[10px] font-mono"></textarea>
                <button type="button" onclick="restoreBackupFromPastedJSON()" class="w-full py-2 rounded-xl bg-gr-teal text-white font-bold text-[11px]">Restaurar Texto Colado</button>
              </div>
            </details>

            <div class="pt-2 border-t border-gr-border">
              <button type="button" onclick="confirmDeleteAllBooks()" class="w-full py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold">Apagar Todos os Livros do Acervo</button>
            </div>
          </div>
        </div>

        <!-- Bloco 5: Desempenho de Capas & Diagnóstico Automatizado -->
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-gr-brown block">Capas &amp; Desempenho do Acervo</span>
              <p id="coverStorageStatsLabel" class="text-[11px] text-gr-muted">Calculando peso das capas...</p>
            </div>
            <span id="coverStorageWeightPill" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-gr-teal">Leve</span>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="closeBackupSyncModal(); runAutoFetchMissingCoversForLibrary();" class="py-2 px-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold text-[11px] flex items-center justify-center gap-1">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
              <span>Buscar Capas Faltantes</span>
            </button>
            <button type="button" onclick="optimizeAllStoredCovers()" class="py-2 px-2.5 rounded-xl bg-white hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-[11px] flex items-center justify-center gap-1">
              <i data-lucide="minimize-2" class="w-3.5 h-3.5 text-gr-teal"></i>
              <span>Comprimir Capas</span>
            </button>
          </div>

          <div class="pt-2 border-t border-gr-border space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-semibold text-gr-muted">Verificação de integridade do sistema:</span>
              <button type="button" onclick="runSystemDiagnosticsSuite()" class="px-2.5 py-1 rounded-lg bg-gr-brown text-white font-bold text-[10px]">
                Executar Testes
              </button>
            </div>
            <div id="systemDiagnosticsReportBox" class="hidden bg-white p-2.5 rounded-xl border border-gr-border space-y-1 text-[11px]"></div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
