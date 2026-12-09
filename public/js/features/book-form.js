/**
 * Cadastro e edição de livros: escolha inicial, múltiplas séries,
 * upload/compressão de capa, seletor online de capa e detecção de duplicidade.
 */
import { IMPRESSION_TAGS } from '../core/constants.js';
import { state, appHooks } from '../core/state.js';
import { getAllKnownSeriesNames, getBookSeriesList, setBookSeriesList } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  generateLocalId,
  getLocalTodayISO,
  normalizeText,
  refreshIcons,
  showToast
} from '../core/utils.js';
import {
  compressImageElementToCompactDataUrl,
  getCoverDataFromCoversDB,
  isIdbCoverRef,
  normalizeExternalCoverUrl,
  resolveBookCoverSrc,
  storeCompactCoverAndGetRef
} from '../storage/covers-db.js';
import { updateAccountUI } from '../services/firebase-auth.js';
import { persistBookToCloud } from '../services/firebase-cloud.js';
import { findBestCoverOnline, openAmazonSelectModal, searchOnlineCoversMultiSource } from '../services/book-search.js';
import { renderBooks } from './library-view.js';

export function openAddBookChoiceModal() {
  document.getElementById('addBookChoiceModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeAddBookChoiceModal() {
  document.getElementById('addBookChoiceModal')?.classList.add('hidden');
}

export function chooseAddOnline() {
  closeAddBookChoiceModal();
  state.pendingSeriesForOnlineImport = '';
  openAmazonSelectModal();
}

export function chooseAddManual() {
  closeAddBookChoiceModal();
  openNewBookFormModal();
}

export function populateBookFormDropdowns() {
  const fmtSel = document.getElementById('bookFormatSelect');
  if (fmtSel) {
    fmtSel.innerHTML = state.formats.map(f => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.label)}</option>`).join('');
  }
  const locSel = document.getElementById('bookLocationSelect');
  if (locSel) {
    locSel.innerHTML = state.locations.map(l => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('');
  }
  const ownSel = document.getElementById('bookOwnershipSelect');
  if (ownSel) {
    ownSel.innerHTML = state.ownerships.map(o => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.label)}</option>`).join('');
  }
  const seriesListEl = document.getElementById('existingSeriesList');
  if (seriesListEl) {
    seriesListEl.innerHTML = getAllKnownSeriesNames().map(s => `<option value="${escapeHtml(s)}"></option>`).join('');
  }
}

export function renderFormSeriesRows() {
  const container = document.getElementById('formSeriesRowsContainer');
  if (!container) return;
  if (!Array.isArray(state.formSeriesRowsState) || state.formSeriesRowsState.length === 0) {
    state.formSeriesRowsState = [{ name: '', volume: '', readingOrder: '' }];
  }
  container.innerHTML = state.formSeriesRowsState.map((row, idx) => `
    <div class="grid grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-xl border border-gr-border">
      <div class="col-span-6">
        <input type="text" list="existingSeriesList" value="${escapeHtml(row.name)}" oninput="updateFormSeriesRow(${idx}, 'name', this.value)" placeholder="Nome da série / coleção" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2.5 py-1.5 text-xs text-gr-text" />
      </div>
      <div class="col-span-2">
        <input type="text" value="${escapeHtml(row.volume)}" oninput="updateFormSeriesRow(${idx}, 'volume', this.value)" placeholder="Vol." title="Volume / Número na série" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1.5 text-xs text-center text-gr-text" />
      </div>
      <div class="col-span-3">
        <input type="text" value="${escapeHtml(row.readingOrder)}" oninput="updateFormSeriesRow(${idx}, 'readingOrder', this.value)" placeholder="Ord. Leit." title="Ordem de leitura" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1.5 text-xs text-center text-gr-text" />
      </div>
      <div class="col-span-1 flex justify-end">
        ${state.formSeriesRowsState.length > 1
          ? `<button type="button" onclick="removeFormSeriesRow(${idx})" class="p-1 rounded-lg text-red-600 hover:bg-red-50 font-bold" title="Remover série">×</button>`
          : `<span class="text-[10px] text-gr-muted">#1</span>`
        }
      </div>
    </div>
  `).join('');
}

export function addFormSeriesRow() {
  if (!Array.isArray(state.formSeriesRowsState)) state.formSeriesRowsState = [];
  state.formSeriesRowsState.push({ name: '', volume: '', readingOrder: '' });
  renderFormSeriesRows();
  refreshIcons();
}

export function removeFormSeriesRow(idx) {
  if (!Array.isArray(state.formSeriesRowsState) || state.formSeriesRowsState.length <= 1) return;
  state.formSeriesRowsState.splice(idx, 1);
  renderFormSeriesRows();
  refreshIcons();
}

export function updateFormSeriesRow(idx, field, val) {
  if (!state.formSeriesRowsState[idx]) return;
  state.formSeriesRowsState[idx][field] = val;
}

export function renderHalfStarRatingButtons(selectedVal) {
  const box = document.getElementById('halfStarRatingGroup');
  const lbl = document.getElementById('formRatingLabel');
  const inp = document.getElementById('bookRatingValueInput');
  const val = Number(selectedVal) || 0;
  if (inp) inp.value = String(val);
  if (lbl) lbl.textContent = val > 0 ? `${val} ★` : 'Sem nota';
  if (!box) return;

  const steps = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  box.innerHTML = steps.map(s => {
    const active = Math.abs(val - s) < 0.01;
    return `<button type="button" onclick="setFormHalfRating(${s})" class="px-2 py-1 rounded-lg text-[11px] font-bold border transition ${active ? 'bg-amber-500 text-white border-amber-500' : 'bg-gr-bg text-gr-brown border-gr-border hover:bg-gr-tag'}">${s === 0 ? '0' : s}</button>`;
  }).join('');
}

export function setFormHalfRating(val) {
  renderHalfStarRatingButtons(val);
}

export function renderFormShelvesAndImpressions() {
  const shBox = document.getElementById('formShelvesContainer');
  if (shBox) {
    shBox.innerHTML = state.shelves.map(sh => {
      const active = state.formSelectedShelves.has(sh);
      return `<button type="button" onclick="toggleFormShelf('${escapeAttrJs(sh)}')" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">#${escapeHtml(sh)}</button>`;
    }).join('');
  }
  const impBox = document.getElementById('formImpressionsContainer');
  if (impBox) {
    impBox.innerHTML = IMPRESSION_TAGS.map(imp => {
      const active = state.formSelectedImpressions.has(imp);
      return `<button type="button" onclick="toggleFormImpression('${escapeAttrJs(imp)}')" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${active ? 'bg-gr-brown text-white border-gr-brown' : 'bg-gr-bg text-gr-brown border-gr-border'}">${escapeHtml(imp)}</button>`;
    }).join('');
  }
}

export function toggleFormShelf(sh) {
  if (state.formSelectedShelves.has(sh)) state.formSelectedShelves.delete(sh);
  else state.formSelectedShelves.add(sh);
  renderFormShelvesAndImpressions();
}

export function toggleFormImpression(imp) {
  if (state.formSelectedImpressions.has(imp)) state.formSelectedImpressions.delete(imp);
  else state.formSelectedImpressions.add(imp);
  renderFormShelvesAndImpressions();
}

export async function updateCoverPreview(url) {
  let clean = String(url || '').trim();
  const inp = document.getElementById('bookCoverUrlInput');
  const box = document.getElementById('coverPreviewBox');
  const weightBadge = document.getElementById('coverWeightBadge');

  if (clean.startsWith('data:image/')) {
    const { ref, bytes } = await storeCompactCoverAndGetRef(clean);
    clean = ref;
    if (weightBadge) weightBadge.textContent = `Comprimida (${Math.round(bytes / 1024)} KB)`;
  } else if (isIdbCoverRef(clean)) {
    const cached = await getCoverDataFromCoversDB(clean);
    if (weightBadge) weightBadge.textContent = cached ? `Comprimida (${Math.round(cached.length / 1024)} KB)` : 'Armazenamento leve';
  } else if (clean) {
    clean = normalizeExternalCoverUrl(clean);
    if (weightBadge) weightBadge.textContent = 'Link leve (< 1 KB)';
  } else {
    if (weightBadge) weightBadge.textContent = '';
  }

  if (inp && inp.value !== clean) inp.value = clean;
  if (!box) return;

  const resolved = resolveBookCoverSrc(clean);
  if (resolved) {
    box.innerHTML = `<img src="${escapeHtml(resolved)}" alt="Capa" class="w-full h-full object-cover" />`;
  } else {
    box.innerHTML = `<i data-lucide="image" class="w-6 h-6"></i>`;
    refreshIcons();
  }
}

export function handleCoverFileUpload(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const compactDataUrl = compressImageElementToCompactDataUrl(img, 210, 315);
      await updateCoverPreview(compactDataUrl);
      showToast(`Capa otimizada (${Math.round(compactDataUrl.length / 1024)} KB)!`);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export function toggleLoanNoteField() {
  const own = document.getElementById('bookOwnershipSelect')?.value || '';
  const box = document.getElementById('loanNoteBox');
  box?.classList.toggle('hidden', own !== 'emprestado-para' && own !== 'emprestado-de');
}

export function toggleInitialReadDate() {
  const st = document.getElementById('bookStatusInput')?.value || 'to-read';
  document.getElementById('startDateBox')?.classList.toggle('hidden', st !== 'read' && st !== 'reading');
  document.getElementById('readDateBox')?.classList.toggle('hidden', st !== 'read');
  document.getElementById('abandonedDetailsBox')?.classList.toggle('hidden', st !== 'abandoned');
}

export function openNewBookFormModal() {
  populateBookFormDropdowns();
  state.dismissedDuplicateKey = '';
  document.getElementById('duplicateWarningBox')?.classList.add('hidden');
  document.getElementById('bookFormModalTitle').textContent = 'Novo Livro';
  document.getElementById('editBookId').value = '';
  document.getElementById('bookDataSourceInput').value = 'manual';
  document.getElementById('bookTitleInput').value = '';
  document.getElementById('bookAuthorInput').value = '';
  document.getElementById('bookEditionBoxInput').value = '';
  document.getElementById('bookPagesInput').value = '';
  document.getElementById('bookIsbnInput').value = '';
  document.getElementById('bookPublisherInput').value = '';
  document.getElementById('bookLoanNoteInput').value = '';
  document.getElementById('bookStatusInput').value = 'to-read';
  document.getElementById('bookStartDateInput').value = '';
  document.getElementById('bookReadDateInput').value = getLocalTodayISO();
  document.getElementById('bookAbandonedPageInput').value = '';
  document.getElementById('bookAbandonedReasonInput').value = '';
  document.getElementById('bookNotesInput').value = '';

  state.formSeriesRowsState = [{ name: '', volume: '', readingOrder: '' }];
  state.formSelectedShelves = new Set();
  state.formSelectedImpressions = new Set();

  updateCoverPreview('');
  renderFormSeriesRows();
  renderHalfStarRatingButtons(0);
  renderFormShelvesAndImpressions();
  toggleLoanNoteField();
  toggleInitialReadDate();

  document.getElementById('bookFormModal')?.classList.remove('hidden');
  refreshIcons();
}

export function openEditBookModal(bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;
  appHooks.closeBookDetailModal();
  populateBookFormDropdowns();
  state.dismissedDuplicateKey = '';
  document.getElementById('duplicateWarningBox')?.classList.add('hidden');
  document.getElementById('bookFormModalTitle').textContent = 'Editar Livro';
  document.getElementById('editBookId').value = book.id;
  document.getElementById('bookDataSourceInput').value = book.dataSource || 'manual';
  document.getElementById('bookTitleInput').value = book.title || '';
  document.getElementById('bookAuthorInput').value = book.author || '';
  document.getElementById('bookEditionBoxInput').value = book.editionBox || '';
  document.getElementById('bookPagesInput').value = book.pages || '';
  document.getElementById('bookIsbnInput').value = book.isbn || '';
  document.getElementById('bookPublisherInput').value = book.publisher || '';
  document.getElementById('bookFormatSelect').value = book.format || 'fisico';
  document.getElementById('bookLocationSelect').value = book.location || state.locations[0] || 'Em Casa';
  document.getElementById('bookOwnershipSelect').value = book.ownership || 'pessoal';
  document.getElementById('bookLoanNoteInput').value = book.loanNote || '';
  document.getElementById('bookStatusInput').value = book.status || 'to-read';
  const lastReadEntry = Array.isArray(book.readingHistory) && book.readingHistory.length > 0
    ? book.readingHistory[book.readingHistory.length - 1]
    : null;
  document.getElementById('bookStartDateInput').value = book.startDate || lastReadEntry?.startDate || '';
  document.getElementById('bookReadDateInput').value = book.readDate || lastReadEntry?.endDate || getLocalTodayISO();
  document.getElementById('bookAbandonedPageInput').value = book.abandonedPage || '';
  document.getElementById('bookAbandonedReasonInput').value = book.abandonedReason || '';
  document.getElementById('bookNotesInput').value = book.notes || '';

  const existingSeries = getBookSeriesList(book);
  state.formSeriesRowsState = existingSeries.length > 0
    ? existingSeries.map(s => ({ ...s }))
    : [{ name: '', volume: '', readingOrder: '' }];

  state.formSelectedShelves = new Set(Array.isArray(book.shelves) ? book.shelves : []);
  state.formSelectedImpressions = new Set(Array.isArray(book.impressions) ? book.impressions : []);

  updateCoverPreview(book.coverUrl || '');
  renderFormSeriesRows();
  renderHalfStarRatingButtons(book.rating || 0);
  renderFormShelvesAndImpressions();
  toggleLoanNoteField();
  toggleInitialReadDate();

  document.getElementById('bookFormModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeBookFormModal() {
  document.getElementById('bookFormModal')?.classList.add('hidden');
}

export function checkDuplicateWhileTyping() {
  const editId = document.getElementById('editBookId')?.value || '';
  if (editId) return;
  const title = normalizeText(document.getElementById('bookTitleInput')?.value || '');
  const author = normalizeText(document.getElementById('bookAuthorInput')?.value || '');
  const box = document.getElementById('duplicateWarningBox');
  if (!box) return;
  if (title.length < 3) {
    box.classList.add('hidden');
    return;
  }
  const key = `${title}|${author}`;
  if (state.dismissedDuplicateKey === key) return;

  const match = state.books.find(b => normalizeText(b.title) === title && (!author || normalizeText(b.author).includes(author)));
  if (match) {
    document.getElementById('duplicateWarningText').textContent = `"${match.title}" de ${match.author} já está na sua estante.`;
    const btn = document.getElementById('openExistingDuplicateBtn');
    if (btn) {
      btn.onclick = () => {
        closeBookFormModal();
        appHooks.openBookDetailModal(match.id);
      };
    }
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
}

export function dismissDuplicateWarning() {
  const title = normalizeText(document.getElementById('bookTitleInput')?.value || '');
  const author = normalizeText(document.getElementById('bookAuthorInput')?.value || '');
  state.dismissedDuplicateKey = `${title}|${author}`;
  document.getElementById('duplicateWarningBox')?.classList.add('hidden');
}

export async function handleBookSubmit(event) {
  event.preventDefault();
  const editId = document.getElementById('editBookId')?.value || '';
  const title = String(document.getElementById('bookTitleInput')?.value || '').trim();
  const author = String(document.getElementById('bookAuthorInput')?.value || '').trim();
  if (!title || !author) {
    showToast('Preencha Título e Autor.');
    return;
  }

  const status = document.getElementById('bookStatusInput')?.value || 'to-read';
  const startDate = (status === 'read' || status === 'reading') ? (document.getElementById('bookStartDateInput')?.value || '') : '';
  const readDate = status === 'read' ? (document.getElementById('bookReadDateInput')?.value || getLocalTodayISO()) : '';
  const rating = Number(document.getElementById('bookRatingValueInput')?.value) || 0;
  const pages = Number(document.getElementById('bookPagesInput')?.value) || 0;

  const existing = editId ? state.books.find(b => b.id === editId) : null;
  const now = Date.now();

  const bookObj = {
    ...(existing || {}),
    id: editId || generateLocalId('book'),
    title,
    author,
    coverUrl: String(document.getElementById('bookCoverUrlInput')?.value || '').trim(),
    editionBox: String(document.getElementById('bookEditionBoxInput')?.value || '').trim(),
    pages,
    isbn: String(document.getElementById('bookIsbnInput')?.value || '').trim(),
    publisher: String(document.getElementById('bookPublisherInput')?.value || '').trim(),
    format: document.getElementById('bookFormatSelect')?.value || 'fisico',
    location: document.getElementById('bookLocationSelect')?.value || 'Em Casa',
    ownership: document.getElementById('bookOwnershipSelect')?.value || 'pessoal',
    loanNote: String(document.getElementById('bookLoanNoteInput')?.value || '').trim(),
    status,
    startDate,
    readDate,
    abandonedPage: status === 'abandoned' ? (Number(document.getElementById('bookAbandonedPageInput')?.value) || 0) : 0,
    abandonedReason: status === 'abandoned' ? String(document.getElementById('bookAbandonedReasonInput')?.value || '').trim() : '',
    rating,
    shelves: Array.from(state.formSelectedShelves),
    impressions: Array.from(state.formSelectedImpressions),
    notes: String(document.getElementById('bookNotesInput')?.value || '').trim(),
    dataSource: document.getElementById('bookDataSourceInput')?.value || 'manual',
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };

  setBookSeriesList(bookObj, state.formSeriesRowsState);

  if (status === 'read') {
    if (pages > 0) bookObj.currentPage = pages;
    bookObj.currentPercent = 100;
    if (!Array.isArray(bookObj.readingHistory)) bookObj.readingHistory = [];
    if (bookObj.readingHistory.length === 0) {
      bookObj.readingHistory.push({
        id: generateLocalId('read'),
        startDate,
        endDate: readDate,
        pages,
        rating,
        format: bookObj.format,
        comment: ''
      });
    } else if (existing) {
      // Sincroniza correções feitas no formulário do livro lido com o registro principal/mais recente
      const lastIdx = bookObj.readingHistory.length - 1;
      const lastRec = bookObj.readingHistory[lastIdx];
      bookObj.readingHistory[lastIdx] = {
        ...lastRec,
        startDate,
        endDate: readDate || lastRec.endDate || '',
        pages: pages || lastRec.pages || 0,
        rating,
        format: bookObj.format
      };
    }
  }

  if (existing) {
    const idx = state.books.findIndex(b => b.id === editId);
    if (idx >= 0) state.books[idx] = bookObj;
  } else {
    state.books.unshift(bookObj);
  }

  await persistBookToCloud(bookObj);
  closeBookFormModal();
  renderBooks();
  updateAccountUI();
  showToast(existing ? 'Livro atualizado!' : 'Livro adicionado ao acervo!');
}

export async function autoFillSingleBookCoverFromForm() {
  const title = String(document.getElementById('bookTitleInput')?.value || '').trim();
  const author = String(document.getElementById('bookAuthorInput')?.value || '').trim();
  const isbn = String(document.getElementById('bookIsbnInput')?.value || '').trim();
  if (!title && !isbn) {
    showToast('Preencha o título ou ISBN antes de buscar a capa.');
    return;
  }
  const btn = document.getElementById('btnAutoFillFormCover');
  if (btn) btn.disabled = true;
  showToast('Buscando melhor capa online...');
  try {
    const bestUrl = await findBestCoverOnline({ title, author, isbn });
    if (bestUrl) {
      await updateCoverPreview(bestUrl);
      showToast('Capa encontrada e aplicada!');
    } else {
      showToast('Nenhuma capa automática encontrada. Tente "Escolher" para refinar.');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

export function openCoverPickerModal() {
  const title = document.getElementById('bookTitleInput')?.value || '';
  const author = document.getElementById('bookAuthorInput')?.value || '';
  const isbn = document.getElementById('bookIsbnInput')?.value || '';
  const inp = document.getElementById('coverPickerSearchInput');
  if (inp) inp.value = isbn || `${title} ${author}`.trim();
  document.getElementById('coverPickerModal')?.classList.remove('hidden');
  refreshIcons();
  if (inp?.value) runCoverPickerSearch();
}

export function closeCoverPickerModal() {
  document.getElementById('coverPickerModal')?.classList.add('hidden');
}

export async function runCoverPickerSearch() {
  const q = String(document.getElementById('coverPickerSearchInput')?.value || '').trim();
  const body = document.getElementById('coverPickerGridBody');
  if (!body || !q) return;
  body.innerHTML = `<p class="text-xs text-gr-muted text-center py-8">Buscando capas na BrasilAPI, Google Books e Open Library...</p>`;

  try {
    const formTitle = document.getElementById('bookTitleInput')?.value || '';
    const formAuthor = document.getElementById('bookAuthorInput')?.value || '';
    const formIsbn = document.getElementById('bookIsbnInput')?.value || '';

    const candidates = await searchOnlineCoversMultiSource({
      title: formTitle || q,
      author: formAuthor,
      isbn: formIsbn,
      query: q
    });

    if (candidates.length === 0) {
      body.innerHTML = `<p class="text-xs text-gr-muted text-center py-8">Nenhuma capa encontrada. Tente buscar apenas pelo título principal ou ISBN.</p>`;
      return;
    }

    body.innerHTML = `<div class="grid grid-cols-3 gap-2.5">${candidates.map(c => `
      <button type="button" onclick="selectCoverFromPicker('${escapeAttrJs(c.url)}')" class="flex flex-col gap-1 text-left group">
        <div class="aspect-[2/3] w-full rounded-xl overflow-hidden border border-gr-border group-hover:border-gr-teal bg-gr-bg">
          <img src="${escapeHtml(c.url)}" alt="${escapeHtml(c.title || 'Capa')}" loading="lazy" decoding="async" class="w-full h-full object-cover" />
        </div>
        <span class="text-[9px] font-bold text-gr-teal truncate w-full">${escapeHtml(c.source)}</span>
      </button>
    `).join('')}</div>`;
  } catch (e) {
    body.innerHTML = `<p class="text-xs text-red-600 text-center py-8">Erro ao buscar capas.</p>`;
  }
}

export async function selectCoverFromPicker(url) {
  await updateCoverPreview(url);
  closeCoverPickerModal();
  showToast('Capa selecionada!');
}
