/**
 * Painel de filtros combinados, atalhos salvos e gerenciador de taxonomia
 * (locais, categorias/hashtags, formatos e posses).
 */
import { state, appHooks } from '../core/state.js';
import {
  escapeAttrJs,
  escapeHtml,
  generateLocalId,
  getFormatLabel,
  getOwnershipLabel,
  normalizeText,
  refreshIcons,
  showToast
} from '../core/utils.js';
import { persistSettingsToCloud } from '../services/firebase-cloud.js';
import { renderBooks, renderSavedFilterPresetsBar } from './library-view.js';

export function openFilterBottomSheet() {
  renderFilterBottomSheetOptions();
  document.getElementById('filterBottomSheet')?.classList.remove('hidden');
  refreshIcons();
}

export function closeFilterSheetModal() {
  document.getElementById('filterBottomSheet')?.classList.add('hidden');
}

export function renderFilterBottomSheetOptions() {
  const locBox = document.getElementById('filterSheetLocations');
  if (locBox) {
    locBox.innerHTML = ['all', ...state.locations].map(loc => {
      const active = state.filterLocation === loc;
      return `<button type="button" onclick="setFilterLocation('${escapeAttrJs(loc)}')" class="px-3 py-1.5 rounded-full font-semibold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">${loc === 'all' ? 'Todos' : escapeHtml(loc)}</button>`;
    }).join('');
  }
  const shBox = document.getElementById('filterSheetShelves');
  if (shBox) {
    shBox.innerHTML = ['all', ...state.shelves].map(sh => {
      const active = state.filterShelf === sh;
      return `<button type="button" onclick="setFilterShelf('${escapeAttrJs(sh)}')" class="px-3 py-1.5 rounded-full font-semibold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">${sh === 'all' ? 'Todas' : '#' + escapeHtml(sh)}</button>`;
    }).join('');
  }
  const fmtBox = document.getElementById('filterSheetFormats');
  if (fmtBox) {
    fmtBox.innerHTML = [{ id: 'all', label: 'Todos' }, ...state.formats].map(f => {
      const active = state.filterFormat === f.id;
      return `<button type="button" onclick="setFilterFormat('${escapeAttrJs(f.id)}')" class="px-3 py-1.5 rounded-full font-semibold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">${escapeHtml(f.label)}</button>`;
    }).join('');
  }
  const ownBox = document.getElementById('filterSheetOwnerships');
  if (ownBox) {
    ownBox.innerHTML = [{ id: 'all', label: 'Todas' }, ...state.ownerships].map(o => {
      const active = state.filterOwnership === o.id;
      return `<button type="button" onclick="setFilterOwnership('${escapeAttrJs(o.id)}')" class="px-3 py-1.5 rounded-full font-semibold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">${escapeHtml(o.label)}</button>`;
    }).join('');
  }
  const mpBox = document.getElementById('filterSheetMaxPages');
  if (mpBox) {
    mpBox.innerHTML = [0, 150, 250, 400, 600].map(mp => {
      const active = state.filterMaxPages === mp;
      return `<button type="button" onclick="setFilterMaxPages(${mp})" class="px-3 py-1.5 rounded-full font-semibold border ${active ? 'bg-gr-teal text-white border-gr-teal' : 'bg-gr-bg text-gr-brown border-gr-border'}">${mp === 0 ? 'Sem limite' : `Até ${mp} págs`}</button>`;
    }).join('');
  }
}

export function setFilterLocation(loc) { state.filterLocation = loc; state.activePresetId = ''; renderFilterBottomSheetOptions(); renderBooks(); }
export function setFilterShelf(sh) { state.filterShelf = sh; state.activePresetId = ''; renderFilterBottomSheetOptions(); renderBooks(); }
export function setFilterFormat(fmt) { state.filterFormat = fmt; state.activePresetId = ''; renderFilterBottomSheetOptions(); renderBooks(); }
export function setFilterOwnership(own) { state.filterOwnership = own; state.activePresetId = ''; renderFilterBottomSheetOptions(); renderBooks(); }
export function setFilterMaxPages(mp) { state.filterMaxPages = Number(mp) || 0; state.activePresetId = ''; renderFilterBottomSheetOptions(); renderBooks(); }

export function openSaveFilterPresetModal() {
  document.getElementById('newFilterPresetNameInput').value = '';
  document.getElementById('presetCurrentStatusLabel').textContent = state.filterStatus;
  updatePresetPreviewChips();
  renderSavedPresetsManageList();
  document.getElementById('saveFilterPresetModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeSaveFilterPresetModal() {
  document.getElementById('saveFilterPresetModal')?.classList.add('hidden');
}

export function updatePresetPreviewChips() {
  const box = document.getElementById('newFilterPresetPreviewChips');
  if (!box) return;
  const tags = [];
  if (document.getElementById('presetIncludeStatusCheck')?.checked) tags.push(`Aba: ${state.filterStatus}`);
  if (state.filterLocation !== 'all') tags.push(`Local: ${state.filterLocation}`);
  if (state.filterShelf !== 'all') tags.push(`#${state.filterShelf}`);
  if (state.filterFormat !== 'all') tags.push(getFormatLabel(state.filterFormat));
  if (state.filterOwnership !== 'all') tags.push(getOwnershipLabel(state.filterOwnership));
  if (state.filterMaxPages > 0) tags.push(`Até ${state.filterMaxPages} págs`);
  box.innerHTML = tags.map(t => `<span class="px-2 py-0.5 rounded-full bg-white border border-gr-border text-[10px] font-semibold text-gr-brown">${escapeHtml(t)}</span>`).join('');
}

export async function saveCurrentFilterPreset() {
  const name = String(document.getElementById('newFilterPresetNameInput')?.value || '').trim();
  if (!name) {
    showToast('Digite um nome para o atalho.');
    return;
  }
  const incStatus = Boolean(document.getElementById('presetIncludeStatusCheck')?.checked);
  const incSort = Boolean(document.getElementById('presetIncludeSortCheck')?.checked);
  state.filterPresets.push({
    id: generateLocalId('preset'),
    name,
    status: incStatus ? state.filterStatus : '',
    location: state.filterLocation,
    shelf: state.filterShelf,
    format: state.filterFormat,
    ownership: state.filterOwnership,
    maxPages: state.filterMaxPages,
    sortOrder: incSort ? state.sortOrder : ''
  });
  await persistSettingsToCloud();
  renderSavedPresetsManageList();
  renderSavedFilterPresetsBar();
  document.getElementById('newFilterPresetNameInput').value = '';
  showToast('Atalho salvo na estante!');
}

export function renderSavedPresetsManageList() {
  const box = document.getElementById('savedPresetsManageList');
  if (!box) return;
  box.innerHTML = state.filterPresets.map(p => `
    <div class="bg-gr-bg p-2.5 rounded-xl border border-gr-border flex items-center justify-between gap-2">
      <span class="font-bold text-gr-brown truncate">${escapeHtml(p.name)}</span>
      <button type="button" onclick="deleteSavedFilterPreset('${escapeAttrJs(p.id)}')" class="text-red-600 font-bold text-[11px]">Remover</button>
    </div>
  `).join('');
}

export async function deleteSavedFilterPreset(presetId) {
  state.filterPresets = state.filterPresets.filter(p => p.id !== presetId);
  if (state.activePresetId === presetId) state.activePresetId = '';
  await persistSettingsToCloud();
  renderSavedPresetsManageList();
  renderSavedFilterPresetsBar();
}

export function openTaxonomyManagerModal() {
  switchTaxonomyTab('locations');
  document.getElementById('taxonomyManagerModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeTaxonomyManagerModal() {
  document.getElementById('taxonomyManagerModal')?.classList.add('hidden');
}

export function switchTaxonomyTab(tab) {
  state.activeTaxonomyTab = tab;
  document.querySelectorAll('.tax-tab-btn').forEach(btn => {
    const active = btn.getAttribute('data-taxtab') === tab;
    btn.className = active
      ? 'tax-tab-btn flex-1 py-1.5 rounded-xl font-bold bg-gr-brown text-white'
      : 'tax-tab-btn flex-1 py-1.5 rounded-xl font-semibold bg-gr-tag text-gr-brown';
  });
  renderTaxonomyItemsList();
}

export function renderTaxonomyItemsList() {
  const listEl = document.getElementById('taxonomyItemsList');
  if (!listEl) return;
  let items = [];
  if (state.activeTaxonomyTab === 'locations') items = state.locations.map((l, idx) => ({ label: l, idx }));
  else if (state.activeTaxonomyTab === 'shelves') items = state.shelves.map((s, idx) => ({ label: '#' + s, idx }));
  else if (state.activeTaxonomyTab === 'formats') items = state.formats.map((f, idx) => ({ label: f.label, idx }));
  else items = state.ownerships.map((o, idx) => ({ label: o.label, idx }));

  listEl.innerHTML = items.map(it => `
    <div class="bg-gr-bg p-2.5 rounded-xl border border-gr-border flex items-center justify-between">
      <span class="font-semibold text-gr-brown">${escapeHtml(it.label)}</span>
      <button type="button" onclick="removeTaxonomyItem('${state.activeTaxonomyTab}', ${it.idx})" class="text-red-600 font-bold text-[11px]">Remover</button>
    </div>
  `).join('');
}

export async function addTaxonomyItemFromManager() {
  const inp = document.getElementById('newTaxonomyItemInput');
  const raw = String(inp?.value || '').trim();
  if (!raw) return;
  if (state.activeTaxonomyTab === 'locations') {
    if (!state.locations.includes(raw)) state.locations.push(raw);
  } else if (state.activeTaxonomyTab === 'shelves') {
    const cleanTag = normalizeText(raw.replace(/^#+/, ''));
    if (cleanTag && !state.shelves.includes(cleanTag)) state.shelves.push(cleanTag);
  } else if (state.activeTaxonomyTab === 'formats') {
    const id = normalizeText(raw).replace(/[^a-z0-9]+/g, '-');
    if (id && !state.formats.some(f => f.id === id)) state.formats.push({ id, label: raw });
  } else {
    const id = normalizeText(raw).replace(/[^a-z0-9]+/g, '-');
    if (id && !state.ownerships.some(o => o.id === id)) state.ownerships.push({ id, label: raw });
  }
  inp.value = '';
  await persistSettingsToCloud();
  renderTaxonomyItemsList();
  renderFilterBottomSheetOptions();
  showToast('Item adicionado!');
}

export async function removeTaxonomyItem(type, idx) {
  if (type === 'locations' && state.locations.length > 1) state.locations.splice(idx, 1);
  else if (type === 'shelves' && state.shelves.length > 1) state.shelves.splice(idx, 1);
  else if (type === 'formats' && state.formats.length > 1) state.formats.splice(idx, 1);
  else if (type === 'ownerships' && state.ownerships.length > 1) state.ownerships.splice(idx, 1);
  await persistSettingsToCloud();
  renderTaxonomyItemsList();
  renderFilterBottomSheetOptions();
}

export function openNewLocationModal() {
  document.getElementById('newLocationInput').value = '';
  document.getElementById('newLocationModal')?.classList.remove('hidden');
}

export function closeNewLocationModal() {
  document.getElementById('newLocationModal')?.classList.add('hidden');
}

export async function saveNewLocation() {
  const val = String(document.getElementById('newLocationInput')?.value || '').trim();
  if (!val) return;
  if (!state.locations.includes(val)) state.locations.push(val);
  await persistSettingsToCloud();
  appHooks.populateBookFormDropdowns();
  document.getElementById('bookLocationSelect').value = val;
  closeNewLocationModal();
  showToast(`Local "${val}" criado!`);
}

export function openNewShelfModal() {
  document.getElementById('newShelfInput').value = '';
  document.getElementById('newShelfModal')?.classList.remove('hidden');
}

export function closeNewShelfModal() {
  document.getElementById('newShelfModal')?.classList.add('hidden');
}

export async function saveNewShelf() {
  const clean = normalizeText(String(document.getElementById('newShelfInput')?.value || '').replace(/^#+/, ''));
  if (!clean) return;
  if (!state.shelves.includes(clean)) state.shelves.push(clean);
  state.formSelectedShelves.add(clean);
  await persistSettingsToCloud();
  appHooks.renderFormShelvesAndImpressions();
  closeNewShelfModal();
  showToast(`Categoria #${clean} criada!`);
}
