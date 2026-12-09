/**
 * Navegação principal, filtros/ordenação, renderização progressiva da estante,
 * card "Relembrar Trechos" e seleção/edição em lote.
 */
import { state, appHooks } from '../core/state.js';
import { getBookSeriesList } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  getFormatLabel,
  getOwnershipLabel,
  getStatusBadgeInfo,
  normalizeText,
  refreshIcons,
  renderStarRatingHtml,
  showToast
} from '../core/utils.js';
import { getCoverThumbHtml, hydrateSingleIdbCoverInDom, resolveBookCoverSrc, isIdbCoverRef } from '../storage/covers-db.js';
import { saveAllToLocalVault } from '../storage/vault-local.js';
import { updateAccountUI } from '../services/firebase-auth.js';
import { deleteBookFromCloud, persistBooksBatchToCloud, persistSettingsToCloud } from '../services/firebase-cloud.js';

export function switchBottomNav(viewName) {
  const views = ['library', 'journal', 'stats'];
  for (const v of views) {
    const sec = document.getElementById(`view-${v}`);
    const navBtn = document.getElementById(`nav-${v}`);
    const active = v === viewName;
    sec?.classList.toggle('hidden', !active);
    if (navBtn) {
      navBtn.className = active
        ? 'flex-1 py-2.5 flex flex-col items-center gap-0.5 text-gr-teal font-bold text-[11px]'
        : 'flex-1 py-2.5 flex flex-col items-center gap-0.5 text-gr-muted font-semibold text-[11px]';
    }
  }
  const addBtn = document.getElementById('floatingAddBookBtn');
  if (addBtn) addBtn.classList.toggle('hidden', viewName !== 'library');

  if (viewName === 'stats') appHooks.renderStats();
  if (viewName === 'journal') appHooks.renderGlobalJournal();
  refreshIcons();
}

export function setStatusFilter(status) {
  state.filterStatus = status;
  state.isSeriesView = status === 'series';
  state.isCoversView = status === 'covers';
  state.activePresetId = '';

  document.querySelectorAll('.status-tab-btn').forEach(btn => {
    const isSelected = btn.getAttribute('data-status') === status;
    btn.className = isSelected
      ? 'status-tab-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold bg-gr-brown text-white transition flex items-center gap-1.5'
      : 'status-tab-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gr-tag text-gr-brown transition flex items-center gap-1.5';
  });

  renderBooks();
}

export function setSortOrder(val) {
  state.sortOrder = val || 'recent';
  renderBooks();
}

export function getFilteredAndSortedBooks() {
  const q = normalizeText(state.searchQuery);
  return state.books.filter(book => {
    if (!state.isSeriesView && !state.isCoversView && state.filterStatus !== 'all') {
      if ((book.status || 'to-read') !== state.filterStatus) return false;
    }
    if (state.filterLocation !== 'all' && (book.location || 'Em Casa') !== state.filterLocation) return false;
    if (state.filterShelf !== 'all') {
      const bShelves = Array.isArray(book.shelves) ? book.shelves : [];
      if (!bShelves.includes(state.filterShelf)) return false;
    }
    if (state.filterFormat !== 'all' && (book.format || 'fisico') !== state.filterFormat) return false;
    if (state.filterOwnership !== 'all' && (book.ownership || 'pessoal') !== state.filterOwnership) return false;
    if (state.filterMaxPages > 0) {
      const p = Number(book.pages) || 0;
      if (p <= 0 || p > state.filterMaxPages) return false;
    }
    if (q) {
      const sNames = getBookSeriesList(book).map(s => s.name).join(' ');
      const hay = normalizeText(`${book.title || ''} ${book.author || ''} ${sNames} ${book.publisher || ''} ${book.isbn || ''} ${(book.shelves || []).join(' ')}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => {
    switch (state.sortOrder) {
      case 'queue':
        return (Number(a.queueOrder) || 999999) - (Number(b.queueOrder) || 999999);
      case 'title-asc':
        return String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
      case 'title-desc':
        return String(b.title || '').localeCompare(String(a.title || ''), 'pt-BR');
      case 'author-asc':
        return String(a.author || '').localeCompare(String(b.author || ''), 'pt-BR');
      case 'pages-desc':
        return (Number(b.pages) || 0) - (Number(a.pages) || 0);
      case 'pages-asc':
        return (Number(a.pages) || 999999) - (Number(b.pages) || 999999);
      case 'rating-desc':
        return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      case 'read-date-desc':
        return String(b.readDate || '').localeCompare(String(a.readDate || ''));
      default:
        return (Number(b.updatedAt) || Number(b.createdAt) || 0) - (Number(a.updatedAt) || Number(a.createdAt) || 0);
    }
  });
}

export function updateTabCounts() {
  const counts = { all: state.books.length, reading: 0, 'to-read': 0, read: 0, 'shelf-only': 0, abandoned: 0 };
  for (const b of state.books) {
    const st = b.status || 'to-read';
    if (counts[st] !== undefined) counts[st]++;
  }
  for (const [k, v] of Object.entries(counts)) {
    const el = document.getElementById(`count-${k}`);
    if (el) el.textContent = String(v);
  }
}

export function updateFilterIndicators() {
  let activeCount = 0;
  const chips = [];
  if (state.filterLocation !== 'all') {
    activeCount++;
    chips.push(`<button type="button" onclick="setFilterLocation('all')" class="px-2.5 py-1 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-bold">Local: ${escapeHtml(state.filterLocation)} ×</button>`);
  }
  if (state.filterShelf !== 'all') {
    activeCount++;
    chips.push(`<button type="button" onclick="setFilterShelf('all')" class="px-2.5 py-1 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-bold">#${escapeHtml(state.filterShelf)} ×</button>`);
  }
  if (state.filterFormat !== 'all') {
    activeCount++;
    chips.push(`<button type="button" onclick="setFilterFormat('all')" class="px-2.5 py-1 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-bold">${escapeHtml(getFormatLabel(state.filterFormat))} ×</button>`);
  }
  if (state.filterOwnership !== 'all') {
    activeCount++;
    chips.push(`<button type="button" onclick="setFilterOwnership('all')" class="px-2.5 py-1 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-bold">${escapeHtml(getOwnershipLabel(state.filterOwnership))} ×</button>`);
  }
  if (state.filterMaxPages > 0) {
    activeCount++;
    chips.push(`<button type="button" onclick="setFilterMaxPages(0)" class="px-2.5 py-1 rounded-full bg-teal-50 border border-gr-teal/30 text-gr-teal text-[11px] font-bold">Até ${state.filterMaxPages} págs ×</button>`);
  }

  const badge = document.getElementById('activeFilterBadge');
  if (badge) {
    badge.textContent = String(activeCount);
    badge.classList.toggle('hidden', activeCount === 0);
  }
  const chipsContainer = document.getElementById('activeFilterChips');
  if (chipsContainer) {
    chipsContainer.innerHTML = chips.join('');
    chipsContainer.classList.toggle('hidden', chips.length === 0);
  }
}

export function renderSavedFilterPresetsBar() {
  const bar = document.getElementById('savedFilterPresetsBar');
  if (!bar) return;
  if (!Array.isArray(state.filterPresets) || state.filterPresets.length === 0) {
    bar.innerHTML = '';
    return;
  }
  bar.innerHTML = state.filterPresets.map(p => {
    const isActive = state.activePresetId === p.id;
    return `
      <button type="button" onclick="toggleSavedFilterPreset('${escapeAttrJs(p.id)}')" class="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${isActive ? 'bg-gr-teal text-white border-gr-teal' : 'bg-white text-gr-muted border-gr-border hover:bg-gr-tag'}">
        ${escapeHtml(p.name)}
      </button>
    `;
  }).join('');
}

export function toggleSavedFilterPreset(presetId) {
  if (state.activePresetId === presetId) {
    resetAllFilters();
    return;
  }
  const p = state.filterPresets.find(x => x.id === presetId);
  if (!p) return;
  state.activePresetId = p.id;
  if (p.status) {
    state.filterStatus = p.status;
    state.isSeriesView = p.status === 'series';
    state.isCoversView = p.status === 'covers';
    document.querySelectorAll('.status-tab-btn').forEach(btn => {
      const isSelected = btn.getAttribute('data-status') === state.filterStatus;
      btn.className = isSelected
        ? 'status-tab-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold bg-gr-brown text-white transition flex items-center gap-1.5'
        : 'status-tab-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gr-tag text-gr-brown transition flex items-center gap-1.5';
    });
  }
  state.filterLocation = p.location || 'all';
  state.filterShelf = p.shelf || 'all';
  state.filterFormat = p.format || 'all';
  state.filterOwnership = p.ownership || 'all';
  state.filterMaxPages = Number(p.maxPages) || 0;
  if (p.sortOrder) {
    state.sortOrder = p.sortOrder;
    const sortSel = document.getElementById('sortOrderSelect');
    if (sortSel) sortSel.value = state.sortOrder;
  }
  renderBooks();
}

export function resetAllFilters() {
  state.activePresetId = '';
  state.filterLocation = 'all';
  state.filterShelf = 'all';
  state.filterFormat = 'all';
  state.filterOwnership = 'all';
  state.filterMaxPages = 0;
  appHooks.renderFilterBottomSheetOptions();
  renderBooks();
}

export function getAllJournalEntriesFlat() {
  const all = [];
  for (const b of state.books) {
    const entries = Array.isArray(b.journalEntries) ? b.journalEntries : [];
    for (const e of entries) {
      all.push({
        bookId: b.id,
        bookTitle: b.title || 'Sem título',
        bookAuthor: b.author || 'Autor desconhecido',
        bookCover: b.coverUrl || '',
        ...e
      });
    }
  }
  return all;
}

export function renderRecallQuoteCard() {
  const container = document.getElementById('recallQuoteCardContainer');
  if (!container) return;
  if (!state.recallCardEnabled || state.isSeriesView || state.isCoversView) {
    container.innerHTML = '';
    return;
  }
  const quotes = getAllJournalEntriesFlat().filter(e => (e.quote && e.quote.trim()) || (e.note && e.note.trim()));
  if (quotes.length === 0) {
    container.innerHTML = '';
    return;
  }

  const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const idx = Math.abs((state.recallCardMode === 'day' ? daySeed : 0) + state.recallManualOffset) % quotes.length;
  const item = quotes[idx];

  if (state.recallCardMinimized) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-gr-border px-3.5 py-2 flex items-center justify-between gap-2 card-soft">
        <span class="text-[11px] font-bold text-gr-brown flex items-center gap-1.5">
          <i data-lucide="sparkles" class="w-3.5 h-3.5 text-gr-teal"></i>
          <span>Relembrar Trechos (${quotes.length})</span>
        </span>
        <button type="button" onclick="toggleRecallCardMinimized()" class="text-[11px] font-bold text-gr-teal">Expandir</button>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="bg-white rounded-2xl border border-gr-border p-3.5 space-y-2 card-soft">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-wider text-gr-teal flex items-center gap-1">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
          <span>Relembrar Trecho</span>
        </span>
        <div class="flex items-center gap-2">
          <button type="button" onclick="cycleRecallQuote()" class="text-[11px] font-bold text-gr-teal hover:underline">Outro</button>
          <button type="button" onclick="toggleRecallCardMinimized()" class="text-[11px] text-gr-muted">Ocultar</button>
        </div>
      </div>
      ${item.quote ? `<blockquote onclick="openBookDetailModal('${escapeAttrJs(item.bookId)}')" class="font-serif text-xs text-gr-brown leading-relaxed cursor-pointer line-clamp-3">“${escapeHtml(item.quote)}”</blockquote>` : ''}
      ${item.note ? `<p onclick="openBookDetailModal('${escapeAttrJs(item.bookId)}')" class="text-xs text-gr-text leading-relaxed cursor-pointer line-clamp-2">${escapeHtml(item.note)}</p>` : ''}
      <div class="flex items-center justify-between text-[11px] text-gr-muted">
        <span class="truncate font-semibold text-gr-brown">${escapeHtml(item.bookTitle)}</span>
        ${item.page ? `<span class="shrink-0">pág. ${escapeHtml(item.page)}</span>` : ''}
      </div>
    </div>
  `;
}

export function cycleRecallQuote() {
  state.recallManualOffset++;
  renderRecallQuoteCard();
  refreshIcons();
}

export function toggleRecallCardMinimized() {
  state.recallCardMinimized = !state.recallCardMinimized;
  renderRecallQuoteCard();
  refreshIcons();
}

export function toggleRecallCardEnabled() {
  state.recallCardEnabled = !state.recallCardEnabled;
  const btn = document.getElementById('btnToggleRecallSetting');
  if (btn) {
    btn.textContent = state.recallCardEnabled ? 'Ativo' : 'Desativado';
    btn.className = state.recallCardEnabled
      ? 'px-3 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-gr-teal border border-gr-teal/30'
      : 'px-3 py-1 rounded-full text-[11px] font-semibold bg-gr-tag text-gr-muted border border-gr-border';
  }
  persistSettingsToCloud();
  renderRecallQuoteCard();
  refreshIcons();
}

export function updateMissingCoversActionButton() {
  const btn = document.getElementById('btnAutoFetchMissingCovers');
  const lbl = document.getElementById('btnAutoFetchCoversLabel');
  if (!btn || !lbl) return;
  const missingCount = state.books.filter(b => !String(b.coverUrl || '').trim()).length;
  if (state.isAutoFetchingCovers) {
    btn.classList.remove('hidden');
    return;
  }
  if (missingCount > 0) {
    btn.classList.remove('hidden');
    lbl.textContent = `Capas (${missingCount})`;
  } else {
    btn.classList.add('hidden');
  }
}

export function buildBookListCardHtml(book) {
  const isSelected = state.selectedBookIds.has(book.id);
  const stInfo = getStatusBadgeInfo(book.status);
  const sList = getBookSeriesList(book);
  const seriesBadge = sList.length > 0
    ? `<div class="text-[10px] font-bold text-gr-teal truncate">${escapeHtml(sList.map(s => s.volume ? `${s.name} #${s.volume}` : s.name).join(' · '))}</div>`
    : '';

  const totalPages = Number(book.pages) || 0;
  const curPage = Number(book.currentPage) || 0;
  const pct = totalPages > 0 ? Math.min(100, Math.round((curPage / totalPages) * 100)) : (Number(book.currentPercent) || 0);

  const readingBar = book.status === 'reading' ? `
    <div class="pt-1.5 space-y-1">
      <div class="flex items-center justify-between text-[11px]">
        <span class="font-semibold text-gr-teal">${totalPages > 0 ? `Pág. ${curPage} de ${totalPages} (${pct}%)` : `${pct}% lido`}</span>
        <button type="button" onclick="event.stopPropagation(); openQuickProgressModal('${escapeAttrJs(book.id)}')" class="px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-gr-teal font-bold border border-gr-teal/30">
          Atualizar
        </button>
      </div>
      <div class="w-full h-1.5 rounded-full bg-gr-tag overflow-hidden">
        <div class="h-full bg-gr-teal rounded-full transition-all" style="width: ${pct}%"></div>
      </div>
    </div>
  ` : '';

  const tagsHtml = (Array.isArray(book.shelves) && book.shelves.length > 0)
    ? `<div class="flex flex-wrap gap-1 pt-1">${book.shelves.slice(0, 4).map(t => `<span class="px-1.5 py-0.5 rounded-md bg-gr-tag text-gr-muted text-[10px] font-medium">#${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  return `
    <article onclick="${state.batchSelectMode ? `toggleBookBatchSelection('${escapeAttrJs(book.id)}')` : `openBookDetailModal('${escapeAttrJs(book.id)}')`}" class="book-card-perf bg-white rounded-2xl border ${isSelected ? 'border-gr-teal ring-2 ring-gr-teal/25' : 'border-gr-border'} p-3 flex items-start gap-3 cursor-pointer card-soft transition">
      ${state.batchSelectMode ? `
        <div class="pt-1 shrink-0">
          <div class="w-5 h-5 rounded-md border ${isSelected ? 'bg-gr-teal border-gr-teal text-white' : 'bg-gr-bg border-gr-border'} flex items-center justify-center text-xs font-bold">${isSelected ? '✓' : ''}</div>
        </div>
      ` : ''}
      ${getCoverThumbHtml(book, 'w-12 h-18')}
      <div class="min-w-0 flex-1">
        ${seriesBadge}
        <h3 class="font-serif font-bold text-sm text-gr-brown leading-snug truncate">${escapeHtml(book.title)}</h3>
        <p class="text-xs text-gr-muted truncate">${escapeHtml(book.author)}</p>
        <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
          <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${stInfo.cls}">${stInfo.label}</span>
          ${renderStarRatingHtml(book.rating)}
          ${totalPages > 0 ? `<span class="text-[10px] text-gr-muted">${totalPages} págs</span>` : ''}
          ${book.location ? `<span class="text-[10px] text-gr-muted">· ${escapeHtml(book.location)}</span>` : ''}
        </div>
        ${readingBar}
        ${tagsHtml}
      </div>
    </article>
  `;
}

export function buildCoverGridCardHtml(book) {
  const isSelected = state.selectedBookIds.has(book.id);
  const stInfo = getStatusBadgeInfo(book.status);
  const resolvedSrc = resolveBookCoverSrc(book.coverUrl);
  const isPendingIdb = isIdbCoverRef(book.coverUrl) && !resolvedSrc;
  if (isPendingIdb) {
    setTimeout(() => hydrateSingleIdbCoverInDom(book.coverUrl), 0);
  }
  return `
    <div onclick="${state.batchSelectMode ? `toggleBookBatchSelection('${escapeAttrJs(book.id)}')` : `openBookDetailModal('${escapeAttrJs(book.id)}')`}" class="cover-card-perf bg-white rounded-2xl border ${isSelected ? 'border-gr-teal ring-2 ring-gr-teal/30' : 'border-gr-border'} p-2 flex flex-col gap-1.5 cursor-pointer card-soft transition">
      <div ${isPendingIdb ? `data-idb-cover="${escapeHtml(book.coverUrl)}" data-alt="${escapeHtml(book.title)}"` : ''} class="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-gr-tag border border-gr-border">
        ${resolvedSrc
          ? `<img src="${escapeHtml(resolvedSrc)}" alt="${escapeHtml(book.title)}" loading="lazy" decoding="async" class="w-full h-full object-cover" />`
          : `<div class="w-full h-full flex items-center justify-center p-2 text-center font-serif font-bold text-[11px] text-gr-brown">${escapeHtml(book.title)}</div>`
        }
        ${state.batchSelectMode ? `<div class="absolute top-1.5 right-1.5 w-5 h-5 rounded-full ${isSelected ? 'bg-gr-teal text-white' : 'bg-white/90 text-gr-brown border border-gr-border'} flex items-center justify-center text-[11px] font-bold">${isSelected ? '✓' : ''}</div>` : ''}
      </div>
      <div class="min-w-0">
        <div class="font-serif font-bold text-[11px] text-gr-brown truncate">${escapeHtml(book.title)}</div>
        <div class="text-[10px] text-gr-muted truncate">${escapeHtml(book.author)}</div>
        <span class="inline-block mt-1 px-1.5 py-0.5 rounded-md border text-[9px] font-bold ${stInfo.cls}">${stInfo.label}</span>
      </div>
    </div>
  `;
}

export function renderItemsInChunks(container, items, htmlBuilder, genId) {
  if (!container) return;
  const INITIAL_BATCH = 36;
  const CHUNK_SIZE = 54;
  container.innerHTML = items.slice(0, INITIAL_BATCH).map(htmlBuilder).join('');
  if (items.length <= INITIAL_BATCH) return;

  let cursor = INITIAL_BATCH;
  const pump = () => {
    if (genId !== state.renderBooksGeneration) return;
    const slice = items.slice(cursor, cursor + CHUNK_SIZE);
    if (slice.length === 0) return;
    container.insertAdjacentHTML('beforeend', slice.map(htmlBuilder).join(''));
    cursor += CHUNK_SIZE;
    if (cursor < items.length) {
      requestAnimationFrame(pump);
    }
  };
  requestAnimationFrame(pump);
}

export function renderBooks() {
  const genId = ++state.renderBooksGeneration;
  updateTabCounts();
  updateFilterIndicators();
  updateMissingCoversActionButton();
  renderSavedFilterPresetsBar();
  renderRecallQuoteCard();

  const listContainer = document.getElementById('booksListContainer');
  const coversContainer = document.getElementById('coversGridContainer');
  const seriesContainer = document.getElementById('seriesGroupsContainer');
  const emptyBox = document.getElementById('emptyStateBox');

  const filtered = getFilteredAndSortedBooks();

  if (state.isSeriesView) {
    listContainer?.classList.add('hidden');
    coversContainer?.classList.add('hidden');
    seriesContainer?.classList.remove('hidden');
    emptyBox?.classList.add('hidden');
    appHooks.renderSeriesGroupsView();
    refreshIcons();
    return;
  }

  seriesContainer?.classList.add('hidden');

  if (filtered.length === 0) {
    listContainer?.classList.add('hidden');
    coversContainer?.classList.add('hidden');
    emptyBox?.classList.remove('hidden');
    refreshIcons();
    return;
  }

  emptyBox?.classList.add('hidden');

  if (state.isCoversView) {
    listContainer?.classList.add('hidden');
    coversContainer?.classList.remove('hidden');
    renderItemsInChunks(coversContainer, filtered, buildCoverGridCardHtml, genId);
    refreshIcons();
    return;
  }

  coversContainer?.classList.add('hidden');
  listContainer?.classList.remove('hidden');
  renderItemsInChunks(listContainer, filtered, buildBookListCardHtml, genId);
  refreshIcons();
}

export function toggleBatchSelectMode() {
  state.batchSelectMode = !state.batchSelectMode;
  state.selectedBookIds.clear();
  document.getElementById('batchActionBar')?.classList.toggle('hidden', !state.batchSelectMode);
  updateBatchCounter();
  renderBooks();
}

export function toggleBookBatchSelection(bookId) {
  if (state.selectedBookIds.has(bookId)) state.selectedBookIds.delete(bookId);
  else state.selectedBookIds.add(bookId);
  updateBatchCounter();
  renderBooks();
}

export function selectAllVisibleBooks() {
  for (const b of getFilteredAndSortedBooks()) state.selectedBookIds.add(b.id);
  updateBatchCounter();
  renderBooks();
}

export function updateBatchCounter() {
  const el = document.getElementById('batchSelectedCount');
  if (el) el.textContent = String(state.selectedBookIds.size);
}

export function openBatchEditModal() {
  if (state.selectedBookIds.size === 0) {
    showToast('Selecione pelo menos um livro.');
    return;
  }
  document.getElementById('batchLocationSelect').innerHTML = `<option value="">— Não alterar —</option>` + state.locations.map(l => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('');
  document.getElementById('batchOwnershipSelect').innerHTML = `<option value="">— Não alterar —</option>` + state.ownerships.map(o => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.label)}</option>`).join('');
  document.getElementById('batchAddShelfSelect').innerHTML = `<option value="">— Não adicionar —</option>` + state.shelves.map(s => `<option value="${escapeHtml(s)}">#${escapeHtml(s)}</option>`).join('');
  document.getElementById('batchEditModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeBatchEditModal() {
  document.getElementById('batchEditModal')?.classList.add('hidden');
}

export async function applyBatchEdit() {
  const st = document.getElementById('batchStatusSelect')?.value || '';
  const loc = document.getElementById('batchLocationSelect')?.value || '';
  const own = document.getElementById('batchOwnershipSelect')?.value || '';
  const sh = document.getElementById('batchAddShelfSelect')?.value || '';

  const updated = [];
  for (const id of state.selectedBookIds) {
    const b = state.books.find(x => x.id === id);
    if (!b) continue;
    if (st) b.status = st;
    if (loc) b.location = loc;
    if (own) b.ownership = own;
    if (sh) {
      if (!Array.isArray(b.shelves)) b.shelves = [];
      if (!b.shelves.includes(sh)) b.shelves.push(sh);
    }
    b.updatedAt = Date.now();
    updated.push(b);
  }

  await persistBooksBatchToCloud(updated);
  closeBatchEditModal();
  toggleBatchSelectMode();
  showToast(`${updated.length} livro(s) atualizados!`);
}

export function executeBatchDelete() {
  const count = state.selectedBookIds.size;
  if (count === 0) return;
  appHooks.openDeleteConfirmModal('Excluir Selecionados', `Excluir ${count} livro(s) selecionado(s)?`, async () => {
    const ids = Array.from(state.selectedBookIds);
    state.books = state.books.filter(b => !state.selectedBookIds.has(b.id));
    for (const id of ids) await deleteBookFromCloud(id);
    closeBatchEditModal();
    toggleBatchSelectMode();
    updateAccountUI();
    showToast(`${count} livro(s) excluídos.`);
  });
}

export function confirmDeleteAllBooks() {
  if (state.books.length === 0) {
    showToast('Seu acervo já está vazio.');
    return;
  }
  appHooks.openDeleteConfirmModal(
    'Apagar Todos os Livros',
    `Deseja apagar todos os ${state.books.length} livro(s) deste acervo? Esta ação não pode ser desfeita.`,
    async () => {
      const ids = state.books.map(b => b.id);
      state.books = [];
      for (const id of ids) await deleteBookFromCloud(id);
      if (state.batchSelectMode) toggleBatchSelectMode();
      await saveAllToLocalVault();
      appHooks.closeBackupSyncModal?.();
      renderBooks();
      updateAccountUI();
      showToast('Todos os livros foram removidos.');
    }
  );
}
