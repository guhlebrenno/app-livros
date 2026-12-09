/**
 * Templates HTML dos modais de importação (LibraryThing, Goodreads, Kindle) e navegador Google Drive.
 */

export function getImportDriveModalsHtml() {
  return `
  <!-- =====================================================================
       MODAL: IMPORTAÇÃO LIBRARYTHING (TSV), GOODREADS (CSV) & KINDLE (.TXT)
       ===================================================================== -->
  <div id="goodreadsImportModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <h2 class="font-serif font-bold text-base text-gr-brown">Importar Biblioteca &amp; Grifos</h2>
        <button type="button" onclick="closeGoodreadsImportModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="px-4 pt-3 flex gap-1.5">
        <button type="button" onclick="switchImportTab('librarything')" id="tabImportLibraryThingBtn" class="flex-1 py-2 rounded-xl text-[11px] font-bold bg-gr-brown text-white transition">LibraryThing (.tsv)</button>
        <button type="button" onclick="switchImportTab('goodreads')" id="tabImportGoodreadsBtn" class="flex-1 py-2 rounded-xl text-[11px] font-bold bg-gr-tag text-gr-brown transition">Goodreads (.csv)</button>
        <button type="button" onclick="switchImportTab('kindle')" id="tabImportKindleBtn" class="flex-1 py-2 rounded-xl text-[11px] font-bold bg-gr-tag text-gr-brown transition">Kindle (.txt)</button>
      </div>

      <!-- Aba 1: LibraryThing (.tsv) -->
      <div id="importTabLibraryThingPanel" class="p-4 overflow-y-auto space-y-3 text-xs">
        <p class="text-gr-muted leading-relaxed">
          Selecione o arquivo <strong class="text-gr-brown">.tsv</strong> exportado do LibraryThing em <strong>Arquivos do Celular</strong> (toque em <strong>Drive</strong> na tela de arquivos para escolher do Google Drive) ou busque na pasta <strong class="text-gr-teal">Meu Acervo</strong>.
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="py-2.5 px-3 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition">
            <i data-lucide="folder-open" class="w-4 h-4 text-gr-brown"></i>
            <span>Arquivos do Celular (.tsv)</span>
            <input type="file" id="libraryThingTsvInput" accept=".tsv,.tab,.txt,text/tab-separated-values,text/plain,application/octet-stream,text/*" onchange="handleLibraryThingFileSelect(event)" class="hidden" />
          </label>
          <button type="button" onclick="openGoogleDrivePicker('librarything-tsv')" class="py-2.5 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <i data-lucide="hard-drive" class="w-4 h-4"></i>
            <span>Pasta Meu Acervo (Drive)</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-1.5 bg-gr-bg px-3 py-2 rounded-xl border border-gr-border text-[11px]">
          <span class="text-gr-muted font-semibold">Simular teste (.tsv):</span>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="runLibraryThingSampleTest(1)" class="px-2.5 py-1 rounded-lg bg-white hover:bg-gr-tag border border-gr-border font-bold text-gr-brown">Teste 1 (Coleções &amp; Tags)</button>
            <button type="button" onclick="runLibraryThingSampleTest(2)" class="px-2.5 py-1 rounded-lg bg-white hover:bg-gr-tag border border-gr-border font-bold text-gr-teal">Teste 2 (Séries &amp; Datas)</button>
          </div>
        </div>

        <div id="libraryThingPreviewBox" class="hidden space-y-3 bg-gr-bg p-3.5 rounded-2xl border border-gr-border"></div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeGoodreadsImportModal()" class="px-4 py-2 rounded-xl border border-gr-border text-gr-muted font-semibold">Cancelar</button>
          <button type="button" id="confirmLibraryThingImportBtn" disabled onclick="executeStructuredImport('librarything')" class="bg-gr-teal disabled:opacity-40 hover:bg-gr-tealHover text-white font-bold px-4 py-2 rounded-xl transition">
            Importar do LibraryThing
          </button>
        </div>
      </div>

      <!-- Aba 2: Goodreads (.csv) -->
      <div id="importTabGoodreadsPanel" class="hidden p-4 overflow-y-auto space-y-3 text-xs">
        <p class="text-gr-muted leading-relaxed">
          Selecione o arquivo <strong class="text-gr-brown">goodreads_library_export.csv</strong> em <strong>Arquivos do Celular</strong> (toque em <strong>Drive</strong> na tela de arquivos para escolher do seu Google Drive) ou busque na pasta <strong class="text-gr-teal">Meu Acervo</strong> no Drive.
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="py-2.5 px-3 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition">
            <i data-lucide="folder-open" class="w-4 h-4 text-gr-brown"></i>
            <span>Arquivos do Celular (.csv)</span>
            <input type="file" id="goodreadsCsvInput" accept=".csv,text/csv,text/comma-separated-values,text/plain,application/csv,application/vnd.ms-excel,application/octet-stream,text/*" onchange="handleGoodreadsFileSelect(event)" class="hidden" />
          </label>
          <button type="button" onclick="openGoogleDrivePicker('goodreads-csv')" class="py-2.5 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <i data-lucide="hard-drive" class="w-4 h-4"></i>
            <span>Pasta Meu Acervo (Drive)</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-1.5 bg-gr-bg px-3 py-2 rounded-xl border border-gr-border text-[11px]">
          <span class="text-gr-muted font-semibold">Simular teste (.csv):</span>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="runGoodreadsSampleTest(1)" class="px-2.5 py-1 rounded-lg bg-white hover:bg-gr-tag border border-gr-border font-bold text-gr-brown">Teste 1 (Estantes &amp; Tags)</button>
            <button type="button" onclick="runGoodreadsSampleTest(2)" class="px-2.5 py-1 rounded-lg bg-white hover:bg-gr-tag border border-gr-border font-bold text-gr-teal">Teste 2 (Séries &amp; Leituras)</button>
          </div>
        </div>

        <div id="goodreadsPreviewBox" class="hidden space-y-3 bg-gr-bg p-3.5 rounded-2xl border border-gr-border"></div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeGoodreadsImportModal()" class="px-4 py-2 rounded-xl border border-gr-border text-gr-muted font-semibold">Cancelar</button>
          <button type="button" id="confirmGoodreadsImportBtn" disabled onclick="executeStructuredImport('goodreads')" class="bg-gr-teal disabled:opacity-40 hover:bg-gr-tealHover text-white font-bold px-4 py-2 rounded-xl transition">
            Importar do Goodreads
          </button>
        </div>
      </div>

      <!-- Aba 3: Kindle My Clippings.txt -->
      <div id="importTabKindlePanel" class="hidden p-4 overflow-y-auto space-y-3.5 text-xs">
        <p class="text-gr-muted leading-relaxed">
          Selecione o arquivo <strong class="text-gr-brown">My Clippings.txt</strong> em <strong>Arquivos do Celular</strong> (toque em <strong>Drive</strong> na tela de arquivos para escolher do seu Google Drive) ou procure na pasta <strong class="text-gr-teal">Meu Acervo</strong> no Drive.
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="py-2.5 px-3 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition">
            <i data-lucide="folder-open" class="w-4 h-4 text-gr-brown"></i>
            <span>Arquivos do Celular</span>
            <input type="file" id="kindleClippingsInput" accept=".txt,text/plain,application/octet-stream,text/*" onchange="handleKindleClippingsSelect(event)" class="hidden" />
          </label>
          <button type="button" onclick="openGoogleDrivePicker('kindle-txt')" class="py-2.5 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <i data-lucide="hard-drive" class="w-4 h-4"></i>
            <span>Pasta Meu Acervo (Drive)</span>
          </button>
        </div>

        <label class="flex items-center gap-2 text-gr-brown font-medium cursor-pointer">
          <input type="checkbox" id="kindleIncludeBookmarks" onchange="reparseLastKindleClippings()" class="rounded text-gr-teal focus:ring-gr-teal" />
          <span>Importar também marcadores de página (sem texto destacado)</span>
        </label>

        <div id="kindlePreviewBox" class="hidden space-y-2.5 bg-gr-bg p-3.5 rounded-2xl border border-gr-border">
          <div id="kindleSummaryText" class="font-bold text-gr-brown"></div>
          <div id="kindleBooksMatchList" class="space-y-1.5 max-h-48 overflow-y-auto"></div>
          <label class="flex items-center gap-2 text-gr-brown font-medium cursor-pointer pt-1">
            <input type="checkbox" id="kindleCreateMissingBooks" checked class="rounded text-gr-teal focus:ring-gr-teal" />
            <span>Cadastrar automaticamente livros do Kindle que ainda não estão no acervo</span>
          </label>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeGoodreadsImportModal()" class="px-4 py-2 rounded-xl border border-gr-border text-gr-muted font-semibold">Cancelar</button>
          <button type="button" id="confirmKindleImportBtn" disabled onclick="executeKindleClippingsImport()" class="bg-gr-teal disabled:opacity-40 hover:bg-gr-tealHover text-white font-bold px-4 py-2 rounded-xl transition">
            Importar Grifos
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: NAVEGADOR DE ARQUIVOS DO GOOGLE DRIVE (SOMENTE PASTA MEU ACERVO)
       ===================================================================== -->
  <div id="driveBrowserModal" class="fixed inset-0 z-[65] hidden bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl text-xs">
      <div class="p-4 border-b border-gr-border flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 id="driveBrowserTitle" class="font-serif font-bold text-base text-gr-brown truncate">Pasta Meu Acervo (Drive)</h3>
          <p id="driveBrowserSubtitle" class="text-[11px] text-gr-muted truncate">Arquivos dentro da pasta Meu Acervo no Google Drive</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <a id="driveOpenFolderAppLink" href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener noreferrer" class="hidden px-2.5 py-1.5 rounded-xl bg-teal-50 border border-gr-teal/30 text-gr-teal font-bold text-[11px] flex items-center gap-1">
            <span>Abrir Drive</span>
            <i data-lucide="external-link" class="w-3 h-3"></i>
          </a>
          <button type="button" onclick="closeGoogleDrivePicker()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted shrink-0">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <div class="p-3.5 border-b border-gr-border bg-gr-bg space-y-2">
        <div class="flex gap-1.5">
          <div class="relative flex-1">
            <i data-lucide="search" class="w-3.5 h-3.5 text-gr-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input type="text" id="driveBrowserSearchInput" placeholder="Buscar na pasta Meu Acervo..." onkeydown="if(event.key==='Enter'){event.preventDefault();refreshGoogleDriveFileList();}" class="w-full bg-white rounded-xl border border-gr-border pl-8 pr-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
          </div>
          <button type="button" onclick="refreshGoogleDriveFileList()" class="px-3 py-2 rounded-xl bg-gr-brown text-white font-bold text-xs shrink-0">Buscar</button>
        </div>

        <div class="flex items-center justify-between gap-2 text-[11px]">
          <label class="flex items-center gap-1.5 text-gr-brown font-medium cursor-pointer">
            <input type="checkbox" id="driveFilterByExtCheck" checked onchange="refreshGoogleDriveFileList()" class="rounded text-gr-teal" />
            <span id="driveFilterByExtLabel">Filtrar apenas arquivos compatíveis</span>
          </label>
          <button type="button" onclick="triggerNativeDeviceFilePickerForDriveMode()" class="text-gr-teal font-bold underline shrink-0">Arquivos do celular</button>
        </div>
      </div>

      <div id="driveBrowserListBody" class="p-4 overflow-y-auto flex-1 space-y-2">
        <p class="text-center text-gr-muted py-8">Carregando pasta Meu Acervo no Google Drive...</p>
      </div>
    </div>
  </div>`;
}
