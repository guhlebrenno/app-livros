/**
 * Visualização e gestão de séries, coleções, ordem de leitura e boxes.
 */
import { state, appHooks } from '../core/state.js';
import { addSeriesToBook, getBookSeriesList, removeSeriesFromBookObject } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  generateLocalId,
  getStatusBadgeInfo,
  normalizeText,
  refreshIcons,
  showToast
} from '../core/utils.js';
import { persistBookToCloud, persistBooksBatchToCloud, persistSettingsToCloud } from '../services/firebase-cloud.js';
import { renderBooks } from './library-view.js';

export function renderSeriesGroupsView() {
  const container = document.getElementById('seriesGroupsContainer');
  if (!container) return;

  const q = normalizeText(state.searchQuery);
  const seriesMap = new Map();

  for (const [name, meta] of Object.entries(state.seriesMetadata || {})) {
    const clean = String(name || '').trim();
    if (!clean) continue;
    seriesMap.set(normalizeText(clean), { name: clean, meta: meta || {}, items: [] });
  }

  for (const book of state.books) {
    for (const s of getBookSeriesList(book)) {
      const key = normalizeText(s.name);
      if (!seriesMap.has(key)) {
        seriesMap.set(key, { name: s.name, meta: state.seriesMetadata[s.name] || {}, items: [] });
      }
      seriesMap.get(key).items.push({ book, seriesEntry: s });
    }
  }

  const groups = Array.from(seriesMap.values()).filter(g => {
    if (!q) return true;
    if (normalizeText(g.name).includes(q)) return true;
    return g.items.some(it => normalizeText(`${it.book.title} ${it.book.author}`).includes(q));
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  const unorganizedCount = state.books.filter(b => getBookSeriesList(b).length === 0 && /\([^)]+#\d+\)/.test(b.title || '')).length;

  const headerHtml = `
    <div class="bg-white rounded-2xl border border-gr-border p-3 flex flex-wrap items-center justify-between gap-2 card-soft">
      <div>
        <h3 class="font-serif font-bold text-sm text-gr-brown">Séries &amp; Coleções (${groups.length})</h3>
        <p class="text-[11px] text-gr-muted">Acompanhe volumes, ordem de leitura e boxes</p>
      </div>
      <div class="flex items-center gap-1.5">
        ${unorganizedCount > 0 ? `<button type="button" onclick="organiseGoodreadsSeriesFromLibrary()" class="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-bold text-[11px]">Extrair (${unorganizedCount})</button>` : ''}
        <button type="button" onclick="openNewSeriesModal()" class="px-3 py-1.5 rounded-xl bg-gr-teal hover:bg-gr-tealHover text-white font-bold text-xs flex items-center gap-1">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          <span>Nova Série / Coleção</span>
        </button>
      </div>
    </div>
  `;

  if (groups.length === 0) {
    container.innerHTML = headerHtml + `
      <div class="bg-white rounded-3xl border border-gr-border p-6 text-center space-y-2 card-soft">
        <p class="font-serif font-bold text-sm text-gr-brown">Nenhuma série cadastrada ainda</p>
        <p class="text-xs text-gr-muted">Toque em <strong>+ Nova Série / Coleção</strong> para organizar seus livros em sagas, trilogias ou coleções temáticas.</p>
      </div>
    `;
    return;
  }

  const cardsHtml = groups.map(g => {
    const meta = g.meta || {};
    const sortMode = state.seriesSortOverrides[g.name] || meta.defaultSort || 'publication';
    const sortedItems = [...g.items].sort((a, b) => {
      if (sortMode === 'reading') {
        const ra = parseFloat(a.seriesEntry.readingOrder) || parseFloat(a.seriesEntry.volume) || 9999;
        const rb = parseFloat(b.seriesEntry.readingOrder) || parseFloat(b.seriesEntry.volume) || 9999;
        return ra - rb;
      }
      const va = parseFloat(a.seriesEntry.volume) || parseFloat(a.seriesEntry.readingOrder) || 9999;
      const vb = parseFloat(b.seriesEntry.volume) || parseFloat(b.seriesEntry.readingOrder) || 9999;
      return va - vb;
    });

    const readCount = sortedItems.filter(it => it.book.status === 'read').length;
    const plannedTotal = Number(meta.totalPlanned) || sortedItems.length;
    const pct = plannedTotal > 0 ? Math.min(100, Math.round((readCount / plannedTotal) * 100)) : 0;

    const boxesHtml = (Array.isArray(meta.boxes) && meta.boxes.length > 0) ? `
      <div class="flex flex-wrap gap-1.5 pt-1">
        ${meta.boxes.map(bx => `
          <button type="button" onclick="toggleSeriesBoxStatus('${escapeAttrJs(g.name)}', '${escapeAttrJs(bx.id)}')" class="px-2 py-0.5 rounded-lg border text-[10px] font-bold ${bx.status === 'owned' ? 'bg-teal-50 border-gr-teal/30 text-gr-teal' : 'bg-amber-50 border-amber-300 text-amber-900'}">
            Box: ${escapeHtml(bx.title)} (${bx.status === 'owned' ? 'Tenho' : 'Desejado'})
          </button>
        `).join('')}
      </div>
    ` : '';

    return `
      <div class="bg-white rounded-3xl border border-gr-border p-4 space-y-3 card-soft">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h4 class="font-serif font-bold text-sm text-gr-brown">${escapeHtml(g.name)}</h4>
            <p class="text-[11px] text-gr-muted">${readCount} de ${plannedTotal} volume(s) lido(s) (${pct}%)</p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="openAddBookToSeriesModal('${escapeAttrJs(g.name)}')" class="px-2.5 py-1 rounded-xl bg-teal-50 border border-gr-teal/30 text-gr-teal font-bold text-[11px]">+ Livro</button>
            <button type="button" onclick="openSeriesConfigModal('${escapeAttrJs(g.name)}')" class="p-1.5 rounded-xl bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown" title="Configurar Série">
              <i data-lucide="settings" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>

        <div class="w-full h-1.5 rounded-full bg-gr-tag overflow-hidden">
          <div class="h-full bg-gr-teal rounded-full" style="width: ${pct}%"></div>
        </div>

        ${meta.readingOrderNotes ? `<p class="text-[11px] text-gr-muted bg-gr-bg p-2.5 rounded-xl border border-gr-border">${escapeHtml(meta.readingOrderNotes)}</p>` : ''}
        ${boxesHtml}

        <div class="flex items-center justify-between text-[10px] pt-1">
          <span class="font-bold text-gr-muted uppercase">Volumes na estante (${sortedItems.length})</span>
          <div class="flex gap-1">
            <button type="button" onclick="toggleSeriesCardSort('${escapeAttrJs(g.name)}', 'publication')" class="px-2 py-0.5 rounded-md font-bold ${sortMode === 'publication' ? 'bg-gr-brown text-white' : 'bg-gr-tag text-gr-brown'}">Publicação</button>
            <button type="button" onclick="toggleSeriesCardSort('${escapeAttrJs(g.name)}', 'reading')" class="px-2 py-0.5 rounded-md font-bold ${sortMode === 'reading' ? 'bg-gr-brown text-white' : 'bg-gr-tag text-gr-brown'}">Leitura</button>
          </div>
        </div>

        <div class="space-y-1.5">
          ${sortedItems.length === 0 ? `<p class="text-[11px] text-gr-muted py-2">Nenhum livro vinculado ainda. Toque em <strong>+ Livro</strong>.</p>` : sortedItems.map(it => {
            const st = getStatusBadgeInfo(it.book.status);
            const ordBadge = sortMode === 'reading'
              ? (it.seriesEntry.readingOrder || it.seriesEntry.volume || '•')
              : (it.seriesEntry.volume || it.seriesEntry.readingOrder || '•');
            return `
              <div class="bg-gr-bg p-2 rounded-xl border border-gr-border flex items-center justify-between gap-2">
                <div onclick="openBookDetailModal('${escapeAttrJs(it.book.id)}')" class="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                  <span class="w-6 h-6 rounded-lg bg-white border border-gr-border text-[10px] font-bold text-gr-brown flex items-center justify-center shrink-0">#${escapeHtml(ordBadge)}</span>
                  <div class="min-w-0">
                    <div class="font-semibold text-xs text-gr-brown truncate">${escapeHtml(it.book.title)}</div>
                    <div class="text-[10px] text-gr-muted truncate">${escapeHtml(it.book.author)}</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span class="px-1.5 py-0.5 rounded-md border text-[9px] font-bold ${st.cls}">${st.label}</span>
                  <button type="button" onclick="removeBookFromSeries('${escapeAttrJs(g.name)}', '${escapeAttrJs(it.book.id)}')" class="p-1 text-gr-muted hover:text-red-600" title="Remover da série">×</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = headerHtml + cardsHtml;
}

export function toggleSeriesCardSort(seriesName, mode) {
  state.seriesSortOverrides[seriesName] = mode;
  renderSeriesGroupsView();
  refreshIcons();
}

export async function removeBookFromSeries(seriesName, bookId) {
  const book = state.books.find(b => b.id === bookId);
  if (!book) return;
  removeSeriesFromBookObject(book, seriesName);
  await persistBookToCloud(book);
  renderSeriesGroupsView();
  refreshIcons();
  showToast('Livro removido da coleção.');
}

export async function organiseGoodreadsSeriesFromLibrary() {
  let updated = 0;
  for (const b of state.books) {
    if (getBookSeriesList(b).length > 0) continue;
    const m = String(b.title || '').match(/^(.*?)\s*\(([^()]+?),\s*#?([\d.]+)\)\s*$/);
    if (m) {
      b.title = m[1].trim();
      addSeriesToBook(b, { name: m[2].trim(), volume: m[3].trim(), readingOrder: m[3].trim() });
      updated++;
    }
  }
  if (updated > 0) {
    await persistBooksBatchToCloud(state.books);
    renderBooks();
    showToast(`${updated} livro(s) organizados em séries!`);
  }
}

export function openNewSeriesModal() {
  state.newSeriesSelectedIds.clear();
  document.getElementById('newSeriesNameInput').value = '';
  document.getElementById('newSeriesTotalInput').value = '';
  document.getElementById('newSeriesSortSelect').value = 'publication';
  document.getElementById('newSeriesNotesInput').value = '';
  document.getElementById('newSeriesBooksSearchInput').value = '';
  renderNewSeriesBooksPicker();
  document.getElementById('newSeriesModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeNewSeriesModal() {
  document.getElementById('newSeriesModal')?.classList.add('hidden');
}

export function renderNewSeriesBooksPicker() {
  const listEl = document.getElementById('newSeriesBooksPickerList');
  const badge = document.getElementById('newSeriesSelectedCountBadge');
  if (badge) badge.textContent = `${state.newSeriesSelectedIds.size} selecionado(s)`;
  if (!listEl) return;

  const q = normalizeText(document.getElementById('newSeriesBooksSearchInput')?.value || '');
  const filtered = state.books.filter(b => !q || normalizeText(`${b.title} ${b.author}`).includes(q)).slice(0, 50);

  if (filtered.length === 0) {
    listEl.innerHTML = `<p class="text-[11px] text-gr-muted text-center py-3">Nenhum livro encontrado na estante.</p>`;
    return;
  }

  listEl.innerHTML = filtered.map(b => {
    const checked = state.newSeriesSelectedIds.has(b.id);
    return `
      <label onclick="toggleNewSeriesBookCheck('${escapeAttrJs(b.id)}')" class="bg-white p-2 rounded-xl border ${checked ? 'border-gr-teal' : 'border-gr-border'} flex items-center justify-between gap-2 cursor-pointer">
        <div class="min-w-0">
          <div class="font-semibold text-xs text-gr-brown truncate">${escapeHtml(b.title)}</div>
          <div class="text-[10px] text-gr-muted truncate">${escapeHtml(b.author)}</div>
        </div>
        <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation(); toggleNewSeriesBookCheck('${escapeAttrJs(b.id)}')" class="rounded text-gr-teal" />
      </label>
    `;
  }).join('');
}

export function toggleNewSeriesBookCheck(bookId) {
  if (state.newSeriesSelectedIds.has(bookId)) state.newSeriesSelectedIds.delete(bookId);
  else state.newSeriesSelectedIds.add(bookId);
  renderNewSeriesBooksPicker();
}

export async function saveNewSeriesModal() {
  const name = String(document.getElementById('newSeriesNameInput')?.value || '').trim();
  if (!name) {
    showToast('Digite o nome da série ou coleção.');
    return;
  }
  const totalPlanned = Number(document.getElementById('newSeriesTotalInput')?.value) || 0;
  const defaultSort = document.getElementById('newSeriesSortSelect')?.value || 'publication';
  const readingOrderNotes = String(document.getElementById('newSeriesNotesInput')?.value || '').trim();

  state.seriesMetadata[name] = {
    ...(state.seriesMetadata[name] || {}),
    totalPlanned,
    defaultSort,
    readingOrderNotes
  };

  let idx = 1;
  const changedBooks = [];
  for (const bookId of state.newSeriesSelectedIds) {
    const b = state.books.find(x => x.id === bookId);
    if (b) {
      addSeriesToBook(b, { name, volume: String(idx), readingOrder: String(idx) });
      changedBooks.push(b);
      idx++;
    }
  }

  await persistSettingsToCloud();
  if (changedBooks.length > 0) await persistBooksBatchToCloud(changedBooks);
  closeNewSeriesModal();
  renderBooks();
  showToast(`Série "${name}" criada!`);
}

export function openAddBookToSeriesModal(seriesName) {
  state.addToSeriesSelectedMap.clear();
  document.getElementById('addToSeriesTargetName').value = seriesName;
  document.getElementById('addToSeriesModalSubtitle').textContent = `Coleção: ${seriesName}`;
  document.getElementById('addToSeriesSearchInput').value = '';
  renderAddBookToSeriesList();
  document.getElementById('addBookToSeriesModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeAddBookToSeriesModal() {
  document.getElementById('addBookToSeriesModal')?.classList.add('hidden');
}

export function clearAddToSeriesSearch() {
  const inp = document.getElementById('addToSeriesSearchInput');
  if (inp) inp.value = '';
  renderAddBookToSeriesList();
}

export function renderAddBookToSeriesList() {
  const targetSeries = document.getElementById('addToSeriesTargetName')?.value || '';
  const targetKey = normalizeText(targetSeries);
  const qRaw = document.getElementById('addToSeriesSearchInput')?.value || '';
  const q = normalizeText(qRaw);
  document.getElementById('btnClearAddToSeriesSearch')?.classList.toggle('hidden', !qRaw);

  const listEl = document.getElementById('addToSeriesBooksList');
  if (!listEl) return;

  const candidates = state.books.filter(b => {
    const alreadyIn = getBookSeriesList(b).some(s => normalizeText(s.name) === targetKey);
    if (alreadyIn) return false;
    if (!q) return true;
    const sNames = getBookSeriesList(b).map(s => s.name).join(' ');
    return normalizeText(`${b.title} ${b.author} ${sNames}`).includes(q);
  });

  if (candidates.length === 0) {
    listEl.innerHTML = `<p class="text-[11px] text-gr-muted text-center py-4">Nenhum outro livro encontrado na estante.</p>`;
    return;
  }

  listEl.innerHTML = candidates.map(b => {
    const isSel = state.addToSeriesSelectedMap.has(b.id);
    const selData = state.addToSeriesSelectedMap.get(b.id) || { volume: '', readingOrder: '' };
    return `
      <div class="bg-gr-bg p-2.5 rounded-xl border ${isSel ? 'border-gr-teal' : 'border-gr-border'} space-y-2">
        <div onclick="toggleAddToSeriesBookCheck('${escapeAttrJs(b.id)}')" class="flex items-center justify-between gap-2 cursor-pointer">
          <div class="min-w-0">
            <div class="font-bold text-xs text-gr-brown truncate">${escapeHtml(b.title)}</div>
            <div class="text-[10px] text-gr-muted truncate">${escapeHtml(b.author)}</div>
          </div>
          <input type="checkbox" ${isSel ? 'checked' : ''} onclick="event.stopPropagation(); toggleAddToSeriesBookCheck('${escapeAttrJs(b.id)}')" class="rounded text-gr-teal" />
        </div>
        ${isSel ? `
          <div class="grid grid-cols-2 gap-2 pt-1">
            <input type="text" value="${escapeHtml(selData.volume)}" oninput="updateAddToSeriesMeta('${escapeAttrJs(b.id)}', 'volume', this.value)" placeholder="Vol. (ex: 1)" class="bg-white rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
            <input type="text" value="${escapeHtml(selData.readingOrder)}" oninput="updateAddToSeriesMeta('${escapeAttrJs(b.id)}', 'readingOrder', this.value)" placeholder="Ordem leitura (ex: 1)" class="bg-white rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

export function toggleAddToSeriesBookCheck(bookId) {
  if (state.addToSeriesSelectedMap.has(bookId)) {
    state.addToSeriesSelectedMap.delete(bookId);
  } else {
    const targetSeries = document.getElementById('addToSeriesTargetName')?.value || '';
    const existingCount = state.books.filter(b => getBookSeriesList(b).some(s => normalizeText(s.name) === normalizeText(targetSeries))).length;
    const nextNum = String(existingCount + state.addToSeriesSelectedMap.size + 1);
    state.addToSeriesSelectedMap.set(bookId, { volume: nextNum, readingOrder: nextNum });
  }
  renderAddBookToSeriesList();
}

export function updateAddToSeriesMeta(bookId, field, value) {
  const cur = state.addToSeriesSelectedMap.get(bookId) || { volume: '', readingOrder: '' };
  cur[field] = value;
  state.addToSeriesSelectedMap.set(bookId, cur);
}

export async function confirmAddSelectedBooksToSeries() {
  const seriesName = document.getElementById('addToSeriesTargetName')?.value || '';
  if (!seriesName || state.addToSeriesSelectedMap.size === 0) {
    showToast('Selecione pelo menos um livro da estante.');
    return;
  }
  const updatedBooks = [];
  for (const [bookId, meta] of state.addToSeriesSelectedMap.entries()) {
    const b = state.books.find(x => x.id === bookId);
    if (b) {
      addSeriesToBook(b, { name: seriesName, volume: meta.volume, readingOrder: meta.readingOrder });
      updatedBooks.push(b);
    }
  }
  await persistBooksBatchToCloud(updatedBooks);
  closeAddBookToSeriesModal();
  renderBooks();
  showToast(`${updatedBooks.length} livro(s) adicionados a "${seriesName}"!`);
}

export function startOnlineSearchForSeries() {
  const seriesName = document.getElementById('addToSeriesTargetName')?.value || '';
  state.pendingSeriesForOnlineImport = seriesName;
  closeAddBookToSeriesModal();
  appHooks.openAmazonSelectModal();
}

export function startNewManualBookForSeries() {
  const seriesName = document.getElementById('addToSeriesTargetName')?.value || '';
  closeAddBookToSeriesModal();
  appHooks.openNewBookFormModal();
  state.formSeriesRowsState = [{ name: seriesName, volume: '1', readingOrder: '1' }];
  appHooks.renderFormSeriesRows();
}

export function openSeriesConfigModal(seriesName) {
  document.getElementById('seriesConfigTargetName').value = seriesName;
  document.getElementById('seriesConfigModalName').textContent = seriesName;
  const meta = state.seriesMetadata[seriesName] || {};
  document.getElementById('seriesTotalPlannedInput').value = meta.totalPlanned || '';
  document.getElementById('seriesDefaultSortModeSelect').value = meta.defaultSort || 'publication';
  document.getElementById('seriesReadingOrderNotesInput').value = meta.readingOrderNotes || '';
  renderSeriesBoxesManageList(seriesName);
  document.getElementById('seriesConfigModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeSeriesConfigModal() {
  document.getElementById('seriesConfigModal')?.classList.add('hidden');
}

export function renderSeriesBoxesManageList(seriesName) {
  const listEl = document.getElementById('seriesBoxesManageList');
  if (!listEl) return;
  const meta = state.seriesMetadata[seriesName] || {};
  const boxes = Array.isArray(meta.boxes) ? meta.boxes : [];
  if (boxes.length === 0) {
    listEl.innerHTML = `<p class="text-[11px] text-gr-muted">Nenhum box cadastrado ainda.</p>`;
    return;
  }
  listEl.innerHTML = boxes.map(bx => `
    <div class="bg-white p-2 rounded-xl border border-gr-border flex items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="font-bold text-gr-brown truncate">${escapeHtml(bx.title)}</div>
        <div class="text-[10px] text-gr-muted">Vols: ${escapeHtml(bx.volumes || 'Todos')} · ${bx.status === 'owned' ? 'Tenho' : 'Desejado'}</div>
      </div>
      <button type="button" onclick="removeSeriesBoxEntry('${escapeAttrJs(seriesName)}', '${escapeAttrJs(bx.id)}')" class="text-red-600 font-bold px-2">×</button>
    </div>
  `).join('');
}

export async function addSeriesBoxEntry() {
  const seriesName = document.getElementById('seriesConfigTargetName')?.value || '';
  const title = String(document.getElementById('newSeriesBoxTitleInput')?.value || '').trim();
  const status = document.getElementById('newSeriesBoxStatusSelect')?.value || 'owned';
  const volumes = String(document.getElementById('newSeriesBoxVolsInput')?.value || '').trim();
  if (!seriesName || !title) {
    showToast('Informe o nome do box ou edição.');
    return;
  }
  if (!state.seriesMetadata[seriesName]) state.seriesMetadata[seriesName] = {};
  if (!Array.isArray(state.seriesMetadata[seriesName].boxes)) state.seriesMetadata[seriesName].boxes = [];
  state.seriesMetadata[seriesName].boxes.push({ id: generateLocalId('box'), title, status, volumes });
  document.getElementById('newSeriesBoxTitleInput').value = '';
  document.getElementById('newSeriesBoxVolsInput').value = '';
  renderSeriesBoxesManageList(seriesName);
  await persistSettingsToCloud();
}

export async function removeSeriesBoxEntry(seriesName, boxId) {
  if (!state.seriesMetadata[seriesName]?.boxes) return;
  state.seriesMetadata[seriesName].boxes = state.seriesMetadata[seriesName].boxes.filter(b => b.id !== boxId);
  renderSeriesBoxesManageList(seriesName);
  await persistSettingsToCloud();
}

export async function toggleSeriesBoxStatus(seriesName, boxId) {
  const box = state.seriesMetadata[seriesName]?.boxes?.find(b => b.id === boxId);
  if (!box) return;
  box.status = box.status === 'owned' ? 'wishlist' : 'owned';
  await persistSettingsToCloud();
  renderSeriesGroupsView();
  refreshIcons();
}

export async function saveSeriesConfig() {
  const seriesName = document.getElementById('seriesConfigTargetName')?.value || '';
  if (!seriesName) return;
  const totalPlanned = Number(document.getElementById('seriesTotalPlannedInput')?.value) || 0;
  const defaultSort = document.getElementById('seriesDefaultSortModeSelect')?.value || 'publication';
  const readingOrderNotes = String(document.getElementById('seriesReadingOrderNotesInput')?.value || '').trim();
  state.seriesMetadata[seriesName] = {
    ...(state.seriesMetadata[seriesName] || {}),
    totalPlanned,
    defaultSort,
    readingOrderNotes
  };
  await persistSettingsToCloud();
  closeSeriesConfigModal();
  renderBooks();
  showToast('Configurações da série salvas!');
}
