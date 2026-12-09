/**
 * Templates HTML dos modais de filtros, atalhos, taxonomia, edição em lote,
 * criação/configuração de séries e confirmação de exclusão.
 */

export function getFilterSeriesModalsHtml() {
  return `
  <!-- =====================================================================
       MODAL: PAINEL DE FILTROS COMBINADOS
       ===================================================================== -->
  <div id="filterBottomSheet" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <h3 class="font-serif font-bold text-base text-gr-brown">Filtrar Acervo</h3>
        <div class="flex items-center gap-2">
          <button type="button" onclick="openTaxonomyManagerModal()" class="text-[11px] font-bold text-gr-teal underline">Gerenciar opções</button>
          <button type="button" onclick="closeFilterSheetModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <div class="p-4 overflow-y-auto space-y-4 text-xs">
        <div>
          <span class="block font-bold text-gr-brown mb-1.5">Local Físico</span>
          <div id="filterSheetLocations" class="flex flex-wrap gap-1.5"></div>
        </div>
        <div>
          <span class="block font-bold text-gr-brown mb-1.5">Categorias / Hashtags</span>
          <div id="filterSheetShelves" class="flex flex-wrap gap-1.5"></div>
        </div>
        <div>
          <span class="block font-bold text-gr-brown mb-1.5">Formato</span>
          <div id="filterSheetFormats" class="flex flex-wrap gap-1.5"></div>
        </div>
        <div>
          <span class="block font-bold text-gr-brown mb-1.5">Posse / Origem</span>
          <div id="filterSheetOwnerships" class="flex flex-wrap gap-1.5"></div>
        </div>
        <div>
          <span class="block font-bold text-gr-brown mb-1.5">Limite de Páginas</span>
          <div id="filterSheetMaxPages" class="flex flex-wrap items-center gap-1.5"></div>
        </div>

        <div class="bg-teal-50/70 border border-gr-teal/30 rounded-2xl p-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="font-bold text-gr-brown block text-xs">Atalho Rápido na Estante</span>
            <span class="text-[11px] text-gr-muted block">Salve esta combinação para ativar com 1 toque</span>
          </div>
          <button type="button" onclick="openSaveFilterPresetModal()" class="shrink-0 px-3 py-1.5 rounded-xl bg-gr-teal text-white font-bold text-[11px] flex items-center gap-1">
            <i data-lucide="bookmark-plus" class="w-3.5 h-3.5"></i>
            <span>Salvar Atalho</span>
          </button>
        </div>
      </div>

      <div class="p-4 border-t border-gr-border flex gap-2">
        <button type="button" onclick="resetAllFilters()" class="flex-1 py-2.5 rounded-xl border border-gr-border text-xs font-semibold text-gr-muted">Limpar Filtros</button>
        <button type="button" onclick="closeFilterSheetModal()" class="flex-1 py-2.5 rounded-xl bg-gr-brown text-white text-xs font-bold">Aplicar</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: SALVAR & GERENCIAR ATALHOS DE FILTROS COMBINADOS
       ===================================================================== -->
  <div id="saveFilterPresetModal" class="fixed inset-0 z-[60] hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h3 class="font-serif font-bold text-base text-gr-brown">Atalhos Rápidos de Filtro</h3>
          <p class="text-[11px] text-gr-muted">Salve combinações frequentes para acessar com um toque</p>
        </div>
        <button type="button" onclick="closeSaveFilterPresetModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3.5 text-xs">
        <div class="bg-gr-bg p-3.5 rounded-2xl border border-gr-border space-y-2.5">
          <label class="block font-bold text-gr-brown">Nome do Novo Atalho *</label>
          <input type="text" id="newFilterPresetNameInput" placeholder="Ex: Para Ler em casa — até 250 págs" onkeydown="if(event.key==='Enter'){event.preventDefault();saveCurrentFilterPreset();}" class="w-full bg-white rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />

          <div id="newFilterPresetPreviewChips" class="flex flex-wrap gap-1"></div>

          <label class="flex items-center gap-2 text-[11px] text-gr-brown font-medium cursor-pointer">
            <input type="checkbox" id="presetIncludeStatusCheck" checked onchange="updatePresetPreviewChips()" class="rounded text-gr-teal" />
            <span>Incluir aba de situação atual (<strong id="presetCurrentStatusLabel">Todos</strong>)</span>
          </label>

          <label class="flex items-center gap-2 text-[11px] text-gr-brown font-medium cursor-pointer">
            <input type="checkbox" id="presetIncludeSortCheck" class="rounded text-gr-teal" />
            <span>Incluir ordenação atual</span>
          </label>

          <button type="button" onclick="saveCurrentFilterPreset()" class="w-full py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold">
            Salvar Atalho na Estante
          </button>
        </div>

        <div class="space-y-1.5">
          <span class="block font-bold text-gr-brown">Atalhos Salvos</span>
          <div id="savedPresetsManageList" class="space-y-1.5"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: GERENCIAR LOCAIS, CATEGORIAS, FORMATOS E POSSES
       ===================================================================== -->
  <div id="taxonomyManagerModal" class="fixed inset-0 z-[60] hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl text-xs">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h3 class="font-serif font-bold text-base text-gr-brown">Gerenciar Opções do Acervo</h3>
          <p class="text-[11px] text-gr-muted">Personalize locais, categorias, formatos e posses</p>
        </div>
        <button type="button" onclick="closeTaxonomyManagerModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3 flex-1">
        <div class="flex gap-1">
          <button type="button" onclick="switchTaxonomyTab('locations')" data-taxtab="locations" class="tax-tab-btn flex-1 py-1.5 rounded-xl font-bold bg-gr-brown text-white">Locais</button>
          <button type="button" onclick="switchTaxonomyTab('shelves')" data-taxtab="shelves" class="tax-tab-btn flex-1 py-1.5 rounded-xl font-semibold bg-gr-tag text-gr-brown">Tags</button>
          <button type="button" onclick="switchTaxonomyTab('formats')" data-taxtab="formats" class="tax-tab-btn flex-1 py-1.5 rounded-xl font-semibold bg-gr-tag text-gr-brown">Formatos</button>
          <button type="button" onclick="switchTaxonomyTab('ownerships')" data-taxtab="ownerships" class="tax-tab-btn flex-1 py-1.5 rounded-xl font-semibold bg-gr-tag text-gr-brown">Posses</button>
        </div>

        <div class="flex gap-1.5">
          <input type="text" id="newTaxonomyItemInput" placeholder="Novo item..." onkeydown="if(event.key==='Enter'){event.preventDefault();addTaxonomyItemFromManager();}" class="flex-1 bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          <button type="button" onclick="addTaxonomyItemFromManager()" class="px-3.5 py-2 rounded-xl bg-gr-teal text-white font-bold shrink-0">Adicionar</button>
        </div>

        <div id="taxonomyItemsList" class="space-y-1.5 max-h-60 overflow-y-auto"></div>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAIS RÁPIDOS: NOVO LOCAL & NOVA CATEGORIA (#TAG)
       ===================================================================== -->
  <div id="newLocationModal" class="fixed inset-0 z-[65] hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
    <div class="bg-white w-full max-w-sm rounded-3xl border border-gr-border p-5 space-y-3 shadow-2xl text-xs">
      <h3 class="font-serif font-bold text-base text-gr-brown">Novo Local Físico</h3>
      <input type="text" id="newLocationInput" placeholder="Ex: Estante do Escritório, Casa de Praia..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveNewLocation();}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
      <div class="flex gap-2 pt-1">
        <button type="button" onclick="closeNewLocationModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="saveNewLocation()" class="flex-1 py-2.5 rounded-xl bg-gr-teal text-white font-bold">Salvar</button>
      </div>
    </div>
  </div>

  <div id="newShelfModal" class="fixed inset-0 z-[65] hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
    <div class="bg-white w-full max-w-sm rounded-3xl border border-gr-border p-5 space-y-3 shadow-2xl text-xs">
      <h3 class="font-serif font-bold text-base text-gr-brown">Nova Categoria / Hashtag</h3>
      <input type="text" id="newShelfInput" placeholder="Ex: suspense, nacional, releitura..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveNewShelf();}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
      <div class="flex gap-2 pt-1">
        <button type="button" onclick="closeNewShelfModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="saveNewShelf()" class="flex-1 py-2.5 rounded-xl bg-gr-teal text-white font-bold">Salvar</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: EDIÇÃO EM LOTE
       ===================================================================== -->
  <div id="batchEditModal" class="fixed inset-0 z-[60] hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-gr-border p-5 space-y-3.5 shadow-2xl text-xs">
      <div class="flex items-center justify-between">
        <h3 class="font-serif font-bold text-base text-gr-brown">Editar Livros Selecionados</h3>
        <button type="button" onclick="closeBatchEditModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="space-y-2.5">
        <div>
          <label class="block font-bold text-gr-brown mb-1">Alterar Situação</label>
          <select id="batchStatusSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text">
            <option value="">— Não alterar —</option>
            <option value="to-read">Para Ler</option>
            <option value="reading">Lendo</option>
            <option value="read">Lido</option>
            <option value="shelf-only">Na Estante</option>
            <option value="abandoned">Abandonado</option>
          </select>
        </div>
        <div>
          <label class="block font-bold text-gr-brown mb-1">Alterar Local Físico</label>
          <select id="batchLocationSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
        </div>
        <div>
          <label class="block font-bold text-gr-brown mb-1">Alterar Posse / Origem</label>
          <select id="batchOwnershipSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
        </div>
        <div>
          <label class="block font-bold text-gr-brown mb-1">Adicionar Categoria / Hashtag</label>
          <select id="batchAddShelfSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
        </div>
      </div>

      <div class="flex gap-2 pt-1">
        <button type="button" onclick="executeBatchDelete()" class="px-3.5 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold">Excluir</button>
        <button type="button" onclick="closeBatchEditModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="applyBatchEdit()" class="flex-1 py-2.5 rounded-xl bg-gr-teal text-white font-bold">Aplicar</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: CRIAR NOVA SÉRIE / COLEÇÃO
       ===================================================================== -->
  <div id="newSeriesModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl text-xs">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h3 class="font-serif font-bold text-base text-gr-brown">Nova Série / Coleção</h3>
          <p class="text-[11px] text-gr-muted mt-0.5">Crie a coleção e vincule livros já cadastrados na sua estante</p>
        </div>
        <button type="button" onclick="closeNewSeriesModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3.5">
        <div>
          <label class="block font-bold text-gr-brown mb-1">Nome da Série / Coleção *</label>
          <input type="text" id="newSeriesNameInput" placeholder="Ex: Universo Cosmere, A Saga do Mago..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveNewSeriesModal();}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-gr-brown mb-1">Total de volumes previstos</label>
            <input type="number" id="newSeriesTotalInput" min="0" placeholder="Ex: 7 (0 = livre)" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2" />
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Ordem padrão de exibição</label>
            <select id="newSeriesSortSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-2 font-semibold text-gr-brown">
              <option value="publication">Ordem de Publicação</option>
              <option value="reading">Ordem de Leitura</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block font-bold text-gr-brown mb-1">Notas / Guia de Ordem de Leitura (opcional)</label>
          <textarea id="newSeriesNotesInput" rows="2" placeholder="Ex: Ordem cronológica ou dicas de leitura da coleção..." class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2"></textarea>
        </div>

        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-bold text-gr-brown">Vincular livros já cadastrados (opcional)</span>
            <span id="newSeriesSelectedCountBadge" class="text-[10px] font-bold text-gr-teal">0 selecionado(s)</span>
          </div>
          <input type="text" id="newSeriesBooksSearchInput" oninput="renderNewSeriesBooksPicker()" placeholder="Filtrar livros da estante..." class="w-full bg-white rounded-xl border border-gr-border px-3 py-1.5 text-xs text-gr-text" />
          <div id="newSeriesBooksPickerList" class="space-y-1.5 max-h-48 overflow-y-auto"></div>
        </div>
      </div>

      <div class="p-4 border-t border-gr-border flex gap-2">
        <button type="button" onclick="closeNewSeriesModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="saveNewSeriesModal()" class="flex-1 py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold">Criar Série / Coleção</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: ADICIONAR LIVRO A UMA SÉRIE / COLEÇÃO
       ===================================================================== -->
  <div id="addBookToSeriesModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl text-xs">
      <div class="p-4 border-b border-gr-border flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-serif font-bold text-base text-gr-brown truncate">Adicionar Livros à Coleção</h3>
          <p id="addToSeriesModalSubtitle" class="text-[11px] font-bold text-gr-teal truncate mt-0.5"></p>
        </div>
        <button type="button" onclick="closeAddBookToSeriesModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted shrink-0">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3 flex-1">
        <input type="hidden" id="addToSeriesTargetName" />

        <div class="space-y-1.5">
          <label class="block font-bold text-gr-brown">Escolher livro(s) já cadastrados na minha estante</label>
          <div class="relative">
            <i data-lucide="search" class="w-3.5 h-3.5 text-gr-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input type="text" id="addToSeriesSearchInput" oninput="renderAddBookToSeriesList()" placeholder="Buscar título, autor ou outra série..." class="w-full bg-gr-bg rounded-xl border border-gr-border pl-8 pr-8 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
            <button type="button" id="btnClearAddToSeriesSearch" onclick="clearAddToSeriesSearch()" class="hidden absolute right-2.5 top-1/2 -translate-y-1/2 text-gr-muted hover:text-gr-brown font-bold text-xs">×</button>
          </div>
        </div>

        <div id="addToSeriesBooksList" class="space-y-1.5 max-h-64 overflow-y-auto"></div>

        <div class="pt-2 border-t border-gr-border space-y-1.5">
          <span class="block text-[11px] font-semibold text-gr-muted">O livro ainda não está na sua estante?</span>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" id="btnAddToSeriesSearchOnline" onclick="startOnlineSearchForSeries()" class="py-2 px-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-gr-teal/30 text-gr-teal font-bold text-[11px] flex items-center justify-center gap-1">
              <i data-lucide="search" class="w-3.5 h-3.5"></i>
              <span>Buscar Online</span>
            </button>
            <button type="button" id="btnAddToSeriesNewManual" onclick="startNewManualBookForSeries()" class="py-2 px-2.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-[11px] flex items-center justify-center gap-1">
              <i data-lucide="pen-line" class="w-3.5 h-3.5"></i>
              <span>Cadastrar Manual</span>
            </button>
          </div>
        </div>
      </div>

      <div class="p-4 border-t border-gr-border flex gap-2">
        <button type="button" onclick="closeAddBookToSeriesModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" id="addToSeriesConfirmBtn" onclick="confirmAddSelectedBooksToSeries()" class="flex-1 py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold">Adicionar Selecionados</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: CONFIGURAR SÉRIE, ORDEM DE LEITURA & BOXES
       ===================================================================== -->
  <div id="seriesConfigModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl text-xs">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h3 class="font-serif font-bold text-base text-gr-brown">Configurar Série / Coleção</h3>
          <p id="seriesConfigModalName" class="text-[11px] font-bold text-gr-teal mt-0.5"></p>
        </div>
        <button type="button" onclick="closeSeriesConfigModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3.5">
        <input type="hidden" id="seriesConfigTargetName" />

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-gr-brown mb-1">Total de volumes previstos</label>
            <input type="number" id="seriesTotalPlannedInput" min="0" placeholder="Ex: 7 (0 = livre)" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2" />
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Ordem padrão de exibição</label>
            <select id="seriesDefaultSortModeSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-2.5 py-2 font-semibold text-gr-brown">
              <option value="publication">Ordem de Publicação</option>
              <option value="reading">Ordem de Leitura</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block font-bold text-gr-brown mb-1">Notas / Guia de Ordem de Leitura (opcional)</label>
          <textarea id="seriesReadingOrderNotesInput" rows="2" placeholder="Ex: Ler O Sobrinho do Mago antes de O Leão, a Feiticeira e o Guarda-Roupa..." class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2"></textarea>
        </div>

        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2.5">
          <span class="block font-bold text-gr-brown">Edições Especiais &amp; Boxes da Coleção</span>
          <div class="grid grid-cols-3 gap-1.5">
            <input type="text" id="newSeriesBoxTitleInput" placeholder="Nome (ex: Box Capa Dura)" class="col-span-2 bg-white rounded-xl border border-gr-border px-2.5 py-1.5" />
            <select id="newSeriesBoxStatusSelect" class="bg-white rounded-xl border border-gr-border px-2 py-1.5 font-semibold">
              <option value="owned">Tenho</option>
              <option value="wishlist">Desejado</option>
            </select>
          </div>
          <div class="flex gap-1.5">
            <input type="text" id="newSeriesBoxVolsInput" placeholder="Volumes incluídos (ex: 1-3 ou Todos)" class="flex-1 bg-white rounded-xl border border-gr-border px-2.5 py-1.5" />
            <button type="button" onclick="addSeriesBoxEntry()" class="px-3 py-1.5 rounded-xl bg-gr-teal text-white font-bold shrink-0">+ Box</button>
          </div>
          <div id="seriesBoxesManageList" class="space-y-1.5"></div>
        </div>
      </div>

      <div class="p-4 border-t border-gr-border flex gap-2">
        <button type="button" onclick="closeSeriesConfigModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="saveSeriesConfig()" class="flex-1 py-2.5 rounded-xl bg-gr-teal text-white font-bold">Salvar Série</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: CONFIRMAR EXCLUSÃO
       ===================================================================== -->
  <div id="deleteConfirmModal" class="fixed inset-0 z-[70] hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
    <div class="bg-white w-full max-w-sm rounded-3xl border border-gr-border p-5 space-y-3 shadow-2xl text-xs">
      <h3 id="deleteConfirmTitle" class="font-serif font-bold text-base text-gr-brown">Confirmar Exclusão</h3>
      <p id="deleteConfirmMessage" class="text-gr-muted leading-relaxed"></p>
      <div class="flex gap-2 pt-1">
        <button type="button" onclick="closeDeleteConfirmModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold">Cancelar</button>
        <button type="button" id="confirmDeleteActionBtn" class="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold">Confirmar</button>
      </div>
    </div>
  </div>`;
}
