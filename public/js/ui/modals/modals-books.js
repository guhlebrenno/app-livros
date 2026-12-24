/**
 * Templates HTML dos modais ligados a livros: escolha inicial, ficha detalhada,
 * cadastro/edição, pesquisa online/scanner ISBN, escolha de capa e progresso rápido.
 */

export function getBookModalsHtml() {
  return `
  <!-- =====================================================================
       MODAL: ESCOLHA INICIAL AO ADICIONAR LIVRO (ONLINE OU MANUAL)
       ===================================================================== -->
  <div id="addBookChoiceModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-gr-border p-5 space-y-3.5 shadow-2xl">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="font-serif font-bold text-base text-gr-brown">Adicionar Livro ao Acervo</h3>
          <p class="text-xs text-gr-muted mt-0.5">Como deseja cadastrar este livro?</p>
        </div>
        <button type="button" onclick="closeAddBookChoiceModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <button type="button" onclick="chooseAddOnline()" class="w-full text-left p-4 rounded-2xl bg-teal-50/80 hover:bg-teal-100/80 border border-gr-teal/30 flex items-center gap-3.5 transition">
        <div class="w-11 h-11 rounded-2xl bg-gr-teal text-white flex items-center justify-center shrink-0">
          <i data-lucide="search" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm text-gr-brown">Buscar e Importar Online</div>
          <div class="text-xs text-gr-muted mt-0.5">Pesquise por título, autor ou leitor de código de barras ISBN</div>
        </div>
      </button>

      <button type="button" onclick="chooseAddManual()" class="w-full text-left p-4 rounded-2xl bg-gr-bg hover:bg-gr-tag border border-gr-border flex items-center gap-3.5 transition">
        <div class="w-11 h-11 rounded-2xl bg-gr-brown text-white flex items-center justify-center shrink-0">
          <i data-lucide="pen-line" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm text-gr-brown">Cadastrar Manualmente</div>
          <div class="text-xs text-gr-muted mt-0.5">Preencha os dados e fotografe a capa pela câmera do celular</div>
        </div>
      </button>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: FICHA DETALHADA DO LIVRO (3 ABAS: RESUMO, DIÁRIO, LEITURAS)
       ===================================================================== -->
  <div id="bookDetailModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-start gap-3">
        <div id="detailCoverBox" class="shrink-0"></div>
        <div class="min-w-0 flex-1">
          <div id="detailSeriesBadge" class="hidden text-[11px] font-bold text-gr-teal mb-0.5"></div>
          <h2 id="detailTitle" class="font-serif font-bold text-base text-gr-brown leading-snug"></h2>
          <p id="detailAuthor" class="text-xs text-gr-muted mt-0.5"></p>
          <div id="detailRatingDisplay" class="mt-1"></div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" id="detailEditBtn" class="p-2 rounded-full bg-gr-bg hover:bg-gr-tag text-gr-brown" title="Editar Livro">
            <i data-lucide="pencil" class="w-4 h-4"></i>
          </button>
          <button type="button" onclick="closeBookDetailModal()" class="p-2 rounded-full hover:bg-gr-tag text-gr-muted">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <div class="px-4 pt-2.5 border-b border-gr-border flex gap-2">
        <button type="button" onclick="switchDetailTab('summary')" id="detailTab-summary" class="detail-tab-btn flex-1 pb-2 text-xs font-bold border-b-2 border-gr-teal text-gr-teal">Resumo</button>
        <button type="button" onclick="switchDetailTab('journal')" id="detailTab-journal" class="detail-tab-btn flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted">Diário</button>
        <button type="button" onclick="switchDetailTab('readings')" id="detailTab-readings" class="detail-tab-btn flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted">Leituras</button>
      </div>

      <div id="bookDetailTabBody" class="p-4 overflow-y-auto flex-1"></div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: CADASTRO / EDIÇÃO DE LIVRO
       ===================================================================== -->
  <div id="bookFormModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <h2 id="bookFormModalTitle" class="font-serif font-bold text-base text-gr-brown">Novo Livro</h2>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="openAmazonSelectModal()" class="bg-teal-50 hover:bg-teal-100 text-gr-teal text-[11px] font-bold px-2.5 py-1.5 rounded-full flex items-center gap-1">
            <i data-lucide="search" class="w-3.5 h-3.5"></i>
            <span>Buscar Online</span>
          </button>
          <button type="button" onclick="closeBookFormModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <form id="bookForm" onsubmit="handleBookSubmit(event)" class="p-4 overflow-y-auto space-y-3.5 text-xs">
        <input type="hidden" id="editBookId" />
        <input type="hidden" id="bookDataSourceInput" value="manual" />

        <!-- Alerta de Duplicidade -->
        <div id="duplicateWarningBox" class="hidden bg-amber-50 border border-amber-300 rounded-2xl p-3 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-1.5 text-amber-900 font-bold text-xs">
              <i data-lucide="alert-triangle" class="w-4 h-4 shrink-0"></i>
              <span>Possível livro duplicado encontrado!</span>
            </div>
            <button type="button" onclick="dismissDuplicateWarning()" class="text-[11px] underline text-amber-800">Ignorar</button>
          </div>
          <p id="duplicateWarningText" class="text-[11px] text-amber-900"></p>
          <button type="button" id="openExistingDuplicateBtn" class="w-full py-2 rounded-xl bg-amber-800 text-white font-bold text-[11px]">
            Abrir livro existente para registrar releitura
          </button>
        </div>

        <!-- Título e Autor -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-gr-brown mb-1">Título *</label>
            <input type="text" id="bookTitleInput" required oninput="checkDuplicateWhileTyping()" placeholder="Ex: O Hobbit" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Autor(a) *</label>
            <input type="text" id="bookAuthorInput" required oninput="checkDuplicateWhileTyping()" placeholder="Ex: J.R.R. Tolkien" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          </div>
        </div>

        <!-- Capa do Livro -->
        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border flex items-center gap-3">
          <div id="coverPreviewBox" class="w-16 h-24 rounded-xl bg-white border border-gr-border flex items-center justify-center shrink-0 overflow-hidden text-gr-muted">
            <i data-lucide="image" class="w-6 h-6"></i>
          </div>
          <div class="flex-1 min-w-0 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="font-bold text-gr-brown">Capa do Livro</span>
              <span id="coverWeightBadge" class="text-[10px] font-semibold text-gr-muted"></span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <label class="px-2.5 py-1.5 rounded-xl bg-white border border-gr-border font-semibold text-gr-brown cursor-pointer flex items-center gap-1">
                <i data-lucide="camera" class="w-3.5 h-3.5 text-gr-teal"></i>
                <span>Câmera</span>
                <input type="file" id="cameraCoverInput" accept="image/*" capture="environment" onchange="handleCoverFileUpload(event)" class="hidden" />
              </label>
              <label class="px-2.5 py-1.5 rounded-xl bg-white border border-gr-border font-semibold text-gr-brown cursor-pointer flex items-center gap-1">
                <i data-lucide="image-plus" class="w-3.5 h-3.5 text-gr-teal"></i>
                <span>Galeria</span>
                <input type="file" id="galleryCoverInput" accept="image/*" onchange="handleCoverFileUpload(event)" class="hidden" />
              </label>
              <button type="button" id="btnAutoFillFormCover" onclick="autoFillSingleBookCoverFromForm()" class="px-2.5 py-1.5 rounded-xl bg-gr-teal text-white font-bold flex items-center gap-1">
                <i data-lucide="wand-2" class="w-3.5 h-3.5"></i>
                <span>Auto</span>
              </button>
              <button type="button" onclick="openCoverPickerModal()" class="px-2.5 py-1.5 rounded-xl bg-teal-50 border border-gr-teal/30 font-bold text-gr-teal flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                <span>Escolher</span>
              </button>
              <button type="button" onclick="updateCoverPreview('')" class="px-2 py-1.5 rounded-xl text-red-600 font-semibold">Remover</button>
            </div>
            <input type="text" id="bookCoverUrlInput" oninput="updateCoverPreview(this.value)" placeholder="Ou cole o link (URL) da imagem da capa..." class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px] text-gr-text" />
          </div>
        </div>

        <!-- Séries / Coleções, Volumes, Ordem de Leitura & Box -->
        <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <label class="font-bold text-gr-brown">Séries / Coleções (pode adicionar mais de uma)</label>
            <button type="button" id="btnAddFormSeriesRow" onclick="addFormSeriesRow()" class="px-2.5 py-1 rounded-lg bg-teal-50 border border-gr-teal/30 text-[11px] font-bold text-gr-teal flex items-center gap-1 shrink-0">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>Adicionar série</span>
            </button>
          </div>
          <datalist id="existingSeriesList"></datalist>
          <div id="formSeriesRowsContainer" class="space-y-2"></div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Edição / Box (Opcional)</label>
            <input type="text" id="bookEditionBoxInput" placeholder="Ex: Box Trilogia Capa Dura, Edição Ilustrada..." class="w-full bg-white rounded-xl border border-gr-border px-3 py-1.5 text-xs text-gr-text" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-gr-brown mb-1">Número de Páginas</label>
            <input type="number" id="bookPagesInput" min="0" placeholder="Ex: 320" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">ISBN (Opcional)</label>
            <input type="text" id="bookIsbnInput" placeholder="Ex: 9788595084742" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-gr-brown mb-1">Editora</label>
            <input type="text" id="bookPublisherInput" placeholder="Ex: HarperCollins" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Formato</label>
            <select id="bookFormatSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
          </div>
        </div>

        <!-- Local Físico & Posse -->
        <div class="grid grid-cols-2 gap-2">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="font-bold text-gr-brown">Local</label>
              <button type="button" onclick="openNewLocationModal()" class="text-[10px] font-bold text-gr-teal">+ Novo</button>
            </div>
            <select id="bookLocationSelect" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
          </div>
          <div>
            <label class="block font-bold text-gr-brown mb-1">Posse / Origem</label>
            <select id="bookOwnershipSelect" onchange="toggleLoanNoteField()" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></select>
          </div>
        </div>

        <div id="loanNoteBox" class="hidden">
          <label class="block font-bold text-amber-900 mb-1">Emprestado para / de quem?</label>
          <input type="text" id="bookLoanNoteInput" placeholder="Ex: Emprestado para Cristina em Nov/2026" class="w-full bg-amber-50 rounded-xl border border-amber-300 px-3 py-2 text-xs text-gr-text" />
        </div>

        <!-- Situação de Leitura -->
        <div>
          <label class="block font-bold text-gr-brown mb-1">Situação de Leitura</label>
          <select id="bookStatusInput" onchange="toggleInitialReadDate()" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text">
            <option value="to-read">Para Ler (Fila)</option>
            <option value="reading">Lendo Agora</option>
            <option value="read">Lido</option>
            <option value="shelf-only">Na Estante (Não pretendo ler)</option>
            <option value="abandoned">Abandonado (DNF)</option>
          </select>
        </div>

        <div id="startDateBox" class="hidden">
          <label class="block font-bold text-gr-brown mb-1">Data de Início (opcional)</label>
          <input type="date" id="bookStartDateInput" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
        </div>

        <div id="readDateBox" class="hidden">
          <label class="block font-bold text-gr-teal mb-1">Data de Conclusão</label>
          <input type="date" id="bookReadDateInput" class="w-full bg-teal-50/60 rounded-xl border border-gr-teal/30 px-3 py-2 text-xs text-gr-text" />
        </div>

        <div id="abandonedDetailsBox" class="hidden bg-red-50/70 border border-red-200 rounded-2xl p-3 space-y-2">
          <div>
            <label class="block font-bold text-red-900 mb-1">Parou em qual página?</label>
            <input type="number" id="bookAbandonedPageInput" min="0" placeholder="Ex: 85" class="w-full bg-white rounded-xl border border-red-200 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label class="block font-bold text-red-900 mb-1">Motivo do abandono (opcional)</label>
            <input type="text" id="bookAbandonedReasonInput" placeholder="Ex: Ritmo muito lento..." class="w-full bg-white rounded-xl border border-red-200 px-3 py-1.5 text-xs" />
          </div>
        </div>

        <!-- Avaliação Granular (Meias Estrelas) -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="font-bold text-gr-brown">Avaliação (Meias Estrelas)</label>
            <span id="formRatingLabel" class="text-[11px] font-bold text-gr-teal">Sem nota</span>
          </div>
          <input type="hidden" id="bookRatingValueInput" value="0" />
          <div id="halfStarRatingGroup" class="flex flex-wrap gap-1"></div>
        </div>

        <!-- Categorias / Hashtags -->
        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="font-bold text-gr-brown">Categorias / Hashtags</label>
            <button type="button" onclick="openNewShelfModal()" class="text-[10px] font-bold text-gr-teal">+ Nova</button>
          </div>
          <div id="formShelvesContainer" class="flex flex-wrap gap-1.5"></div>
        </div>

        <!-- Impressões Rápidas -->
        <div>
          <label class="block font-bold text-gr-brown mb-1">Impressões de Leitura</label>
          <div id="formImpressionsContainer" class="flex flex-wrap gap-1.5"></div>
        </div>

        <div>
          <label class="block font-bold text-gr-brown mb-1">Sinopse / Observações</label>
          <textarea id="bookNotesInput" rows="3" placeholder="Anotações gerais sobre o livro..." class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text"></textarea>
        </div>

        <div class="flex gap-2 pt-2">
          <button type="button" onclick="closeBookFormModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border font-semibold text-gr-muted">Cancelar</button>
          <button type="submit" class="flex-1 py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold">Salvar Livro</button>
        </div>
      </form>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: PESQUISA ONLINE & SCANNER DE CÓDIGO DE BARRAS ISBN
       ===================================================================== -->
  <div id="amazonSelectModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border flex items-center justify-between">
        <div>
          <h2 class="font-serif font-bold text-base text-gr-brown">Pesquisa Online &amp; Páginas</h2>
          <p class="text-[11px] text-gr-muted">Busque por APIs ou leia dados direto do Goodreads, Amazon e LibraryThing</p>
        </div>
        <button type="button" onclick="closeAmazonSelectModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="px-4 pt-2.5 border-b border-gr-border flex gap-2 bg-white">
        <button type="button" id="onlineTab-search" onclick="switchOnlineModalTab('search')" class="flex-1 pb-2 text-xs font-bold border-b-2 border-gr-teal text-gr-teal">Pesquisar Online</button>
        <button type="button" id="onlineTab-page" onclick="switchOnlineModalTab('page')" class="flex-1 pb-2 text-xs font-semibold border-b-2 border-transparent text-gr-muted">Ler Página / Link</button>
      </div>

      <div class="p-4 overflow-y-auto space-y-3 text-xs flex-1">
        <!-- ABA 1: PESQUISA VIA APIS -->
        <div id="onlineSearchPanel" class="space-y-3">
          <div class="bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2">
            <div class="flex items-center justify-between gap-2">
              <label class="font-bold text-gr-brown flex items-center gap-1.5">
                <i data-lucide="globe" class="w-3.5 h-3.5 text-gr-teal"></i>
                <span>Onde pesquisar?</span>
              </label>
              <select id="amazonSearchLangSelect" class="bg-teal-50 border border-gr-teal/30 rounded-full px-2.5 py-1 text-[11px] font-bold text-gr-teal">
                <option value="pt" selected>🇧🇷 Português</option>
                <option value="en">🇺🇸 Inglês</option>
                <option value="es">🇪🇸 Espanhol</option>
                <option value="fr">🇫🇷 Francês</option>
                <option value="">🌐 Todos idiomas</option>
              </select>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5" id="searchProviderGroup">
              <button type="button" onclick="setAmazonSearchProvider('all')" data-amz-provider="all" class="amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-bold bg-gr-teal text-white border border-gr-teal text-left flex items-center justify-between">
                <span>Todas fontes</span>
                <span class="text-[9px] opacity-85">★</span>
              </button>
              <button type="button" onclick="setAmazonSearchProvider('amazon')" data-amz-provider="amazon" class="amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-white text-gr-brown border border-gr-border text-left">
                Amazon BR
              </button>
              <button type="button" onclick="setAmazonSearchProvider('brasilapi')" data-amz-provider="brasilapi" class="amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-white text-gr-brown border border-gr-border text-left">
                BrasilAPI (CBL)
              </button>
              <button type="button" onclick="setAmazonSearchProvider('google')" data-amz-provider="google" class="amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-white text-gr-brown border border-gr-border text-left">
                Google Books
              </button>
              <button type="button" onclick="setAmazonSearchProvider('openlibrary')" data-amz-provider="openlibrary" class="amz-provider-btn px-2.5 py-2 rounded-xl text-[11px] font-semibold bg-white text-gr-brown border border-gr-border text-left">
                Open Library
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted mb-1">Título (ou parte)</label>
                <input type="text" id="amazonSearchTitleInput" placeholder="Ex: contos" onkeydown="if(event.key==='Enter'){event.preventDefault();runAmazonOnlineSearch();}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
              </div>
              <div>
                <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted mb-1">Autor(a)</label>
                <input type="text" id="amazonSearchAuthorInput" placeholder="Ex: tolkien" onkeydown="if(event.key==='Enter'){event.preventDefault();runAmazonOnlineSearch();}" class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
              </div>
            </div>

            <div>
              <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted mb-1">ISBN ou Link (Amazon / Goodreads / LibraryThing)</label>
              <div class="flex gap-1.5">
                <input type="text" id="amazonSearchIsbnInput" placeholder="Ex: 9788595084742 ou URL da página..." onkeydown="if(event.key==='Enter'){event.preventDefault();runAmazonOnlineSearch();}" class="flex-1 bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
                <button type="button" onclick="startIsbnBarcodeScanner()" class="bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown px-2.5 py-2 rounded-xl flex items-center justify-center shrink-0" title="Ler código de barras pela câmera">
                  <i data-lucide="scan-barcode" class="w-4 h-4 text-gr-teal"></i>
                </button>
                <button type="button" onclick="runAmazonOnlineSearch()" class="bg-gr-teal hover:bg-gr-tealHover text-white font-bold px-3.5 py-2 rounded-xl shrink-0">Pesquisar</button>
              </div>
            </div>

            <div id="amazonDirectLinkBanner" class="hidden bg-amber-50/90 border border-amber-300 rounded-xl p-2.5 flex items-center justify-between gap-2">
              <span class="text-[11px] text-amber-900 font-medium">Conferir edição direto no site da Amazon Brasil:</span>
              <a id="amazonDirectSearchAnchor" href="https://www.amazon.com.br" target="_blank" rel="noopener noreferrer" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-800 text-white font-bold text-[11px] flex items-center gap-1">
                <span>Abrir Amazon</span>
                <i data-lucide="external-link" class="w-3 h-3"></i>
              </a>
            </div>
          </div>

          <div id="isbnScannerContainer" class="hidden bg-black rounded-2xl overflow-hidden relative">
            <video id="isbnScannerVideo" class="w-full h-44 object-cover"></video>
            <button type="button" onclick="stopIsbnBarcodeScanner()" class="absolute top-2 right-2 bg-white/90 text-gr-brown text-[11px] font-bold px-2.5 py-1 rounded-full">Fechar câmera</button>
            <div class="bg-black/75 text-white text-[11px] text-center py-1.5">Aponte a câmera para o código de barras ISBN do livro</div>
          </div>
        </div>

        <!-- ABA 2: LER PÁGINA DO GOODREADS, AMAZON OU LIBRARYTHING -->
        <div id="onlinePageImportPanel" class="hidden space-y-3">
          <div class="bg-teal-50/70 border border-gr-teal/25 rounded-2xl p-3 space-y-1.5">
            <div class="font-bold text-gr-brown flex items-center gap-1.5">
              <i data-lucide="link-2" class="w-3.5 h-3.5 text-gr-teal"></i>
              <span>Importar direto da página do livro</span>
            </div>
            <p class="text-[11px] text-gr-muted leading-relaxed">
              Funciona com <strong>Goodreads</strong>, <strong>Amazon</strong> e <strong>LibraryThing</strong>. Cole o link abaixo para tentar ler automaticamente, ou cole o código HTML / texto copiado da página.
            </p>
          </div>

          <div>
            <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted mb-1">Link (URL) da página do livro</label>
            <div class="flex gap-1.5">
              <input type="url" id="pageImportUrlInput" placeholder="https://www.goodreads.com/book/show/... ou amazon.com.br/..." onkeydown="if(event.key==='Enter'){event.preventDefault();runPageUrlImport();}" class="flex-1 bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
              <button type="button" onclick="runPageUrlImport()" class="bg-gr-teal hover:bg-gr-tealHover text-white font-bold px-3.5 py-2 rounded-xl shrink-0">Ler Link</button>
            </div>
          </div>

          <div id="pageImportStatusBox" class="hidden rounded-xl px-3 py-2 text-[11px] border"></div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-muted">Ou cole o HTML, texto da página ou dados do Bookmarklet</label>
              <button type="button" onclick="document.getElementById('pageImportContentInput').value=''" class="text-[10px] font-semibold text-gr-muted hover:text-gr-brown">Limpar</button>
            </div>
            <textarea id="pageImportContentInput" rows="4" placeholder="Cole aqui o código-fonte HTML (Ctrl+U → Ctrl+A → Ctrl+C), o texto selecionado da página ou o JSON copiado pelo bookmarklet..." class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-[11px] font-mono text-gr-text focus:outline-none focus:border-gr-teal"></textarea>
            <button type="button" onclick="runPageContentParse()" class="w-full py-2 rounded-xl bg-gr-brown hover:opacity-90 text-white font-bold text-xs flex items-center justify-center gap-1.5">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
              <span>Extrair Dados da Página</span>
            </button>
          </div>

          <details class="bg-gr-bg rounded-2xl border border-gr-border p-3">
            <summary class="font-bold text-gr-brown cursor-pointer select-none flex items-center justify-between">
              <span>Dica rápida: Atalho (Bookmarklet) 1-clique</span>
              <span class="text-[10px] text-gr-teal">Recomendado no PC</span>
            </summary>
            <div class="mt-2 space-y-2 text-[11px] text-gr-muted leading-relaxed">
              <p>Se a Amazon ou o Goodreads bloquearem a leitura automática do link, você pode copiar o atalho abaixo e salvar como favorito no navegador. Quando estiver na página do livro, clique nele e depois cole aqui.</p>
              <button type="button" onclick="copyPageExtractorBookmarklet()" class="px-3 py-1.5 rounded-xl bg-white border border-gr-border text-gr-brown font-bold text-[11px] hover:bg-gr-tag flex items-center gap-1.5">
                <i data-lucide="copy" class="w-3.5 h-3.5 text-gr-teal"></i>
                <span>Copiar código do Bookmarklet</span>
              </button>
              <p class="text-[10px]"><strong>Alternativa simples:</strong> na página do livro, pressione <code>Ctrl+U</code> (ver código-fonte), <code>Ctrl+A</code>, <code>Ctrl+C</code> e cole na caixa acima.</p>
            </div>
          </details>
        </div>

        <div id="amazonSearchResultsBox" class="space-y-2 max-h-56 overflow-y-auto"></div>

        <div id="amazonFieldSelectionBox" class="hidden bg-gr-bg p-3 rounded-2xl border border-gr-border space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="font-bold text-gr-brown">Quais informações deseja importar?</div>
            <a id="amazonSelectedProductLink" href="https://www.amazon.com.br" target="_blank" rel="noopener noreferrer" class="hidden text-[11px] font-bold text-gr-teal underline flex items-center gap-1 shrink-0">
              <span>Ver edição</span>
              <i data-lucide="external-link" class="w-3 h-3"></i>
            </a>
          </div>
          <div id="amazonDetailEnrichStatus" class="hidden text-[11px] text-gr-teal font-medium bg-teal-50/80 border border-gr-teal/25 rounded-xl px-2.5 py-1.5"></div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldTitle" checked /> <span>Título</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldAuthor" checked /> <span>Autor</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldPages" checked /> <span id="lblImpPages">Páginas</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldIsbn" checked /> <span id="lblImpIsbn">ISBN</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldCover" checked /> <span>Capa</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldFormat" checked /> <span>Formato</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldPublisher" checked /> <span>Editora</span></label>
            <label class="flex items-center gap-1.5"><input type="checkbox" id="impFieldNotes" checked /> <span>Sinopse</span></label>
            <label id="impFieldSeriesRow" class="hidden flex items-center gap-1.5 col-span-2"><input type="checkbox" id="impFieldSeries" checked /> <span id="lblImpSeries">Série</span></label>
          </div>
        </div>
      </div>

      <div id="amazonModalFooter" class="hidden p-4 border-t border-gr-border flex gap-2">
        <button type="button" onclick="applyAmazonSelectionToForm()" class="flex-1 py-2.5 rounded-xl border border-gr-border text-xs font-bold text-gr-brown">Revisar no Formulário</button>
        <button type="button" onclick="saveAmazonEditionDirectly()" class="flex-1 py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white text-xs font-bold">Salvar Direto no Acervo</button>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: ESCOLHER CAPA ONLINE
       ===================================================================== -->
  <div id="coverPickerModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md max-h-[88vh] rounded-t-3xl sm:rounded-3xl border border-gr-border flex flex-col overflow-hidden shadow-2xl">
      <div class="p-4 border-b border-gr-border space-y-2.5">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="font-serif font-bold text-base text-gr-brown">Escolher Capa Online</h3>
            <p class="text-[11px] text-gr-muted">Busque pelo título, autor ou ISBN da edição</p>
          </div>
          <button type="button" onclick="closeCoverPickerModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
        <div class="flex gap-2">
          <input type="text" id="coverPickerSearchInput" placeholder="Título, autor ou ISBN..." onkeydown="if(event.key==='Enter'){event.preventDefault();runCoverPickerSearch();}" class="flex-1 bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text focus:outline-none focus:border-gr-teal" />
          <button type="button" onclick="runCoverPickerSearch()" class="bg-gr-teal hover:bg-gr-tealHover text-white font-bold px-3.5 py-2 rounded-xl text-xs shrink-0">Buscar</button>
        </div>
      </div>
      <div id="coverPickerGridBody" class="p-4 overflow-y-auto flex-1">
        <p class="text-xs text-gr-muted text-center py-8">Buscando capas...</p>
      </div>
    </div>
  </div>

  <!-- =====================================================================
       MODAL: EDIÇÃO RÁPIDA DE PROGRESSO (CARD LENDO — ESPELHO PÁGINA <-> %)
       ===================================================================== -->
  <div id="quickProgressModal" class="fixed inset-0 z-50 hidden bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center">
    <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-gr-border p-5 space-y-4 shadow-2xl">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 id="quickProgressTitle" class="font-serif font-bold text-base text-gr-brown truncate">Atualizar Progresso</h3>
          <p id="quickProgressSubtitle" class="text-xs text-gr-muted mt-0.5">Sincronização automática entre página física e % Kindle</p>
        </div>
        <button type="button" onclick="closeQuickProgressModal()" class="p-1.5 rounded-full hover:bg-gr-tag text-gr-muted">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <div class="grid grid-cols-2 gap-2.5 bg-gr-bg p-3 rounded-2xl border border-gr-border">
        <div>
          <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-brown mb-1">Página Atual</label>
          <input type="number" id="quickProgressPageInput" min="0" oninput="syncQuickProgressFromPage()" class="w-full bg-white rounded-xl border border-gr-border px-3 py-2 text-base font-bold text-gr-text text-center" />
          <p id="quickProgressTotalPagesHint" class="text-[10px] text-gr-muted text-center mt-1">de 0 págs</p>
        </div>
        <div>
          <label class="block text-[10px] font-bold uppercase tracking-wider text-gr-teal mb-1">% no Kindle</label>
          <input type="number" id="quickProgressPercentInput" min="0" max="100" oninput="syncQuickProgressFromPercent()" class="w-full bg-white rounded-xl border border-gr-border px-3 py-2 text-base font-bold text-gr-teal text-center" />
          <p id="quickProgressMirrorHint" class="text-[10px] text-gr-muted text-center mt-1">0% concluído</p>
        </div>
      </div>

      <div id="quickProgressNoTotalBox" class="hidden bg-amber-50 border border-amber-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
        <span class="text-[11px] text-amber-900">Informe o total de páginas para converter % em página:</span>
        <input type="number" id="quickProgressCustomTotalInput" min="1" placeholder="Págs" oninput="onQuickCustomTotalChange()" class="w-20 bg-white rounded-lg border border-amber-300 px-2 py-1 text-xs font-bold text-center" />
      </div>

      <div class="flex items-center justify-center gap-2">
        <button type="button" onclick="adjustQuickProgress(1)" class="px-3 py-1.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-xs font-bold text-gr-brown">+1 pág</button>
        <button type="button" onclick="adjustQuickProgress(5)" class="px-3 py-1.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-xs font-bold text-gr-brown">+5 págs</button>
        <button type="button" onclick="adjustQuickProgress(10)" class="px-3 py-1.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-xs font-bold text-gr-brown">+10 págs</button>
        <button type="button" onclick="adjustQuickProgress(25)" class="px-3 py-1.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-xs font-bold text-gr-brown">+25 págs</button>
      </div>

      <div>
        <label class="block text-[11px] font-bold text-gr-brown mb-1">Anotação rápida no Diário (opcional)</label>
        <input type="text" id="quickProgressNoteInput" placeholder="Ex: Capítulo 5 concluído..." class="w-full bg-gr-bg rounded-xl border border-gr-border px-3 py-2 text-xs text-gr-text" />
      </div>

      <div class="flex gap-2 pt-1">
        <button type="button" onclick="closeQuickProgressModal()" class="flex-1 py-2.5 rounded-xl border border-gr-border text-xs font-semibold text-gr-muted">Cancelar</button>
        <button type="button" onclick="saveQuickProgress()" class="flex-1 py-2.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white text-xs font-bold shadow-xs">Salvar Progresso</button>
      </div>
    </div>
  </div>`;
}
