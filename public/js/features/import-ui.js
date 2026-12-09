/**
 * Interface de importação LibraryThing (.tsv), Goodreads (.csv), Kindle (.txt)
 * com pré-visualização, filtros, mapeamento de categorias, editor por livro e 4 testes prontos.
 */
import { SYSTEM_EXCLUSIVE_SHELVES } from '../core/constants.js';
import { state } from '../core/state.js';
import { addSeriesToBook, setBookSeriesList } from '../core/series-utils.js';
import {
  escapeAttrJs,
  escapeHtml,
  generateLocalId,
  getLocalTodayISO,
  getStatusBadgeInfo,
  normalizeText,
  parseTagList,
  refreshIcons,
  showToast
} from '../core/utils.js';
import { updateAccountUI } from '../services/firebase-auth.js';
import { persistBooksBatchToCloud, persistSettingsToCloud } from '../services/firebase-cloud.js';
import { autoFetchMissingCoversInBackground } from '../services/book-search.js';
import {
  buildCategoryMapForRows,
  extractSeriesFromTitle,
  getFieldCI,
  normalizeFlexDateISO,
  parseCsvRecords,
  parseKindleClippingsBlocks,
  parseTsvRecords
} from './import-parsers.js';
import { renderBooks } from './library-view.js';

export function openGoodreadsImportModal() {
  switchImportTab('librarything');
  document.getElementById('goodreadsImportModal')?.classList.remove('hidden');
  refreshIcons();
}

export function closeGoodreadsImportModal() {
  document.getElementById('goodreadsImportModal')?.classList.add('hidden');
}

export function switchImportTab(tab) {
  const panels = {
    librarything: ['importTabLibraryThingPanel', 'tabImportLibraryThingBtn'],
    goodreads: ['importTabGoodreadsPanel', 'tabImportGoodreadsBtn'],
    kindle: ['importTabKindlePanel', 'tabImportKindleBtn']
  };
  for (const [k, [panelId, btnId]] of Object.entries(panels)) {
    const active = k === tab;
    document.getElementById(panelId)?.classList.toggle('hidden', !active);
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.className = active
        ? 'flex-1 py-2 rounded-xl text-[11px] font-bold bg-gr-brown text-white transition'
        : 'flex-1 py-2 rounded-xl text-[11px] font-bold bg-gr-tag text-gr-brown transition';
    }
  }
}

export function resolveRowCategories(source, row) {
  const st = state.structuredImportState[source];
  if (!st) return [];
  const resolved = new Set();

  if (st.options.includeOriginalCategories) {
    for (const rawCat of (row.rawCategories || [])) {
      const rule = st.categoryMap[rawCat];
      if (!rule || rule.action === 'keep') {
        const clean = normalizeText(rawCat.replace(/^#+/, ''));
        if (clean) resolved.add(clean);
      } else if (rule.action === 'map' && rule.target) {
        const clean = normalizeText(rule.target.replace(/^#+/, ''));
        if (clean) resolved.add(clean);
      } else if (rule.action === 'rename' && rule.target) {
        const clean = normalizeText(rule.target.replace(/^#+/, ''));
        if (clean) resolved.add(clean);
      }
    }
  }

  for (const extra of parseTagList(st.options.customTags)) {
    resolved.add(extra);
  }

  if (Array.isArray(row.manualExtraTags)) {
    for (const mt of row.manualExtraTags) {
      const clean = normalizeText(mt.replace(/^#+/, ''));
      if (clean) resolved.add(clean);
    }
  }

  return Array.from(resolved);
}

export function handleLibraryThingFileSelect(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => processLibraryThingTsvContent(String(reader.result || ''), file.name);
  reader.readAsText(file, 'UTF-8');
}

export function processLibraryThingTsvContent(text, fileName) {
  const rawRows = parseTsvRecords(text);
  const parsedRows = rawRows.map((r, idx) => {
    const rawTitle = getFieldCI(r, ['Title', 'Título']);
    if (!rawTitle) return null;
    const { cleanTitle, seriesName, seriesVolume } = extractSeriesFromTitle(rawTitle);
    const author = getFieldCI(r, ['Primary Author', 'Author', 'Authors', 'Autor']) || 'Autor desconhecido';
    const pages = Number(getFieldCI(r, ['Pages', 'Page Count', 'Páginas']).replace(/[^0-9]/g, '')) || 0;
    const isbn = getFieldCI(r, ['ISBNs', 'ISBN', 'ISBN13']).split(/[,;\s]+/)[0]?.replace(/[^0-9Xx]/g, '') || '';
    const pub = getFieldCI(r, ['Publication', 'Publisher', 'Editora']);
    const rating = Number(getFieldCI(r, ['Rating', 'Avaliação']).replace(',', '.')) || 0;
    const dateRead = normalizeFlexDateISO(getFieldCI(r, ['Date Read', 'Read Date', 'Data de Leitura']));
    const dateAdded = normalizeFlexDateISO(getFieldCI(r, ['Entry Date', 'Date Added', 'Data']));
    const collections = getFieldCI(r, ['Collections', 'Coleções']).split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    const tags = getFieldCI(r, ['Tags', 'Etiquetas']).split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    const review = getFieldCI(r, ['Review', 'Comments', 'Private Comments', 'Summary', 'Resenha']);
    const media = getFieldCI(r, ['Media', 'Format', 'Formato']);

    const isRead = Boolean(dateRead) || collections.some(c => /^read$|lido/i.test(c));
    const isReading = collections.some(c => /currently reading|lendo/i.test(c));
    const status = isReading ? 'reading' : (isRead ? 'read' : 'to-read');

    const rawCategories = Array.from(new Set([
      ...tags,
      ...collections.filter(c => !SYSTEM_EXCLUSIVE_SHELVES.has(normalizeText(c)))
    ]));

    return {
      uid: `lt_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      selected: true,
      rawTitle,
      title: cleanTitle,
      author,
      pages,
      isbn,
      publisher: pub,
      rating: Math.min(5, Math.max(0, rating)),
      status,
      dateRead,
      dateAdded,
      filterDate: dateRead || dateAdded,
      seriesName,
      seriesVolume,
      format: /ebook|kindle|digital/i.test(media) ? 'ebook' : (/audio/i.test(media) ? 'audiobook' : 'fisico'),
      location: '',
      ownership: '',
      filterGroups: collections,
      rawCategories,
      manualExtraTags: [],
      review
    };
  }).filter(Boolean);

  initializeStructuredImport('librarything', parsedRows, fileName);
}

export function handleGoodreadsFileSelect(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => processGoodreadsCsvContent(String(reader.result || ''), file.name);
  reader.readAsText(file, 'UTF-8');
}

export function processGoodreadsCsvContent(text, fileName) {
  const rawRows = parseCsvRecords(text);
  const parsedRows = rawRows.map((r, idx) => {
    const rawTitle = getFieldCI(r, ['Title', 'Título']);
    if (!rawTitle) return null;
    const { cleanTitle, seriesName, seriesVolume } = extractSeriesFromTitle(rawTitle);
    const author = getFieldCI(r, ['Author', 'Author l-f', 'Additional Authors', 'Autor']) || 'Autor desconhecido';
    const pages = Number(getFieldCI(r, ['Number of Pages', 'Pages', 'Páginas']).replace(/[^0-9]/g, '')) || 0;
    const isbn = getFieldCI(r, ['ISBN13', 'ISBN']).replace(/[^0-9Xx]/g, '');
    const pub = getFieldCI(r, ['Publisher', 'Editora']);
    const rating = Number(getFieldCI(r, ['My Rating', 'Rating']).replace(',', '.')) || 0;
    const dateRead = normalizeFlexDateISO(getFieldCI(r, ['Date Read', 'Read Date']));
    const dateAdded = normalizeFlexDateISO(getFieldCI(r, ['Date Added']));
    const exclusiveShelf = getFieldCI(r, ['Exclusive Shelf']).trim();
    const bookshelves = getFieldCI(r, ['Bookshelves', 'Shelves']).split(/[,;]+/).map(x => x.trim()).filter(Boolean);
    const review = getFieldCI(r, ['My Review', 'Private Notes', 'Review']);
    const binding = getFieldCI(r, ['Binding', 'Format']);

    const shelfNorm = normalizeText(exclusiveShelf);
    const status = shelfNorm === 'read' || Boolean(dateRead)
      ? 'read'
      : (shelfNorm === 'currently-reading' ? 'reading' : 'to-read');

    const allGrShelves = Array.from(new Set([
      ...(exclusiveShelf ? [exclusiveShelf] : []),
      ...bookshelves
    ]));

    const rawCategories = Array.from(new Set(
      bookshelves.filter(s => !SYSTEM_EXCLUSIVE_SHELVES.has(normalizeText(s)))
    ));

    return {
      uid: `gr_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      selected: true,
      rawTitle,
      title: cleanTitle,
      author,
      pages,
      isbn,
      publisher: pub,
      rating: Math.min(5, Math.max(0, rating)),
      status,
      dateRead,
      dateAdded,
      filterDate: dateRead || dateAdded,
      seriesName,
      seriesVolume,
      format: /kindle|ebook|nook|digital/i.test(binding) ? 'ebook' : (/audio/i.test(binding) ? 'audiobook' : 'fisico'),
      location: '',
      ownership: '',
      filterGroups: allGrShelves,
      rawCategories,
      manualExtraTags: [],
      review
    };
  }).filter(Boolean);

  initializeStructuredImport('goodreads', parsedRows, fileName);
}

export function initializeStructuredImport(source, parsedRows, fileName) {
  const boxId = source === 'librarything' ? 'libraryThingPreviewBox' : 'goodreadsPreviewBox';
  const btnId = source === 'librarything' ? 'confirmLibraryThingImportBtn' : 'confirmGoodreadsImportBtn';
  const box = document.getElementById(boxId);
  const btn = document.getElementById(btnId);

  if (!parsedRows || parsedRows.length === 0) {
    showToast(`Nenhum livro válido encontrado neste arquivo (${fileName}).`);
    box?.classList.add('hidden');
    if (btn) btn.disabled = true;
    return;
  }

  const categoryMap = buildCategoryMapForRows(parsedRows);
  const hasSuggestions = Object.values(categoryMap).some(c => !c.isExact && c.suggestion);

  state.structuredImportState[source] = {
    fileName: fileName || '',
    rows: parsedRows,
    categoryMap,
    showCategoryMapper: hasSuggestions,
    showBookEditor: false,
    editorSearch: '',
    expandedRowId: '',
    filters: {
      dateFrom: '',
      dateTo: '',
      author: '',
      group: 'all',
      status: 'all'
    },
    options: {
      customTags: '',
      includeOriginalCategories: true,
      defaultLocation: state.locations[0] || 'Em Casa',
      defaultOwnership: 'pessoal',
      defaultFormat: 'auto',
      duplicatePolicy: 'skip',
      extractSeries: true,
      fetchCovers: true
    }
  };

  box?.classList.remove('hidden');
  renderStructuredImportPanel(source);
  refreshIcons();
}

export function getFilteredRowsForStructuredImport(source) {
  const st = state.structuredImportState[source];
  if (!st) return [];
  const { dateFrom, dateTo, author, group, status } = st.filters;
  const authorQ = normalizeText(author);

  return st.rows.filter(r => {
    if (dateFrom && r.filterDate && r.filterDate < dateFrom) return false;
    if (dateTo && r.filterDate && r.filterDate > dateTo) return false;
    if ((dateFrom || dateTo) && !r.filterDate) return false;
    if (authorQ && !normalizeText(r.author).includes(authorQ)) return false;
    if (group !== 'all' && !(r.filterGroups || []).includes(group)) return false;
    if (status !== 'all' && r.status !== status) return false;
    return true;
  });
}

export function renderStructuredImportPanel(source) {
  const st = state.structuredImportState[source];
  const boxId = source === 'librarything' ? 'libraryThingPreviewBox' : 'goodreadsPreviewBox';
  const btnId = source === 'librarything' ? 'confirmLibraryThingImportBtn' : 'confirmGoodreadsImportBtn';
  const box = document.getElementById(boxId);
  const confirmBtn = document.getElementById(btnId);
  if (!st || !box) return;

  const isLT = source === 'librarything';
  const groupLabel = isLT ? 'Coleção do LibraryThing' : 'Estante do Goodreads';
  const allGroupsLabel = isLT ? 'Todas as coleções' : 'Todas as estantes';
  const origCatCheckLabel = isLT
    ? 'Importar também tags e coleções originais do LibraryThing'
    : 'Importar também estantes (bookshelves) originais do Goodreads';

  const authorsSet = Array.from(new Set(st.rows.map(r => r.author).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const groupsSet = Array.from(new Set(st.rows.flatMap(r => r.filterGroups || []))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const filteredRows = getFilteredRowsForStructuredImport(source);
  const readyToImportRows = filteredRows.filter(r => r.selected);

  if (confirmBtn) {
    confirmBtn.disabled = readyToImportRows.length === 0;
    confirmBtn.textContent = isLT
      ? `Importar ${readyToImportRows.length} livro(s) do LibraryThing`
      : `Importar ${readyToImportRows.length} livro(s) do Goodreads`;
  }

  const catEntries = Object.entries(st.categoryMap || {});
  const suggestionsCount = catEntries.filter(([, cfg]) => !cfg.isExact && cfg.suggestion).length;

  const categoryMapperHtml = catEntries.length === 0 ? '' : `
    <div class="bg-white p-3 rounded-xl border ${suggestionsCount > 0 ? 'border-gr-teal/50' : 'border-gr-border'} space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="font-bold text-gr-brown text-[11px] flex items-center gap-1.5">
            <i data-lucide="tag" class="w-3.5 h-3.5 text-gr-teal shrink-0"></i>
            <span>Alterar nomes das categorias ou vincular ao app?</span>
          </div>
          <p class="text-[10px] text-gr-muted mt-0.5 leading-relaxed">
            Encontramos <strong>${catEntries.length}</strong> categoria(s) no arquivo.${suggestionsCount > 0 ? ` <span class="text-gr-teal font-bold">${suggestionsCount} têm equivalente no seu app com outro nome!</span>` : ''}
          </p>
        </div>
        <button type="button" onclick="toggleStructuredCategoryMapper('${source}')" class="shrink-0 px-2.5 py-1 rounded-lg bg-teal-50 border border-gr-teal/30 text-gr-teal font-bold text-[10px]">
          ${st.showCategoryMapper ? 'Recolher' : 'Configurar'}
        </button>
      </div>

      ${suggestionsCount > 0 ? `
        <button type="button" onclick="applyAllCategorySuggestions('${source}')" class="w-full py-1.5 px-2.5 rounded-lg bg-gr-teal text-white font-bold text-[10px] flex items-center justify-center gap-1">
          <i data-lucide="sparkles" class="w-3 h-3"></i>
          <span>Vincular automaticamente ${suggestionsCount} categoria(s) equivalentes ao meu app</span>
        </button>
      ` : ''}

      ${st.showCategoryMapper ? `
        <div class="space-y-2 pt-1 max-h-56 overflow-y-auto">
          ${catEntries.map(([rawCat, cfg]) => {
            const appShelfOptions = state.shelves.map(sh =>
              `<option value="map:${escapeHtml(sh)}" ${cfg.action === 'map' && normalizeText(cfg.target) === normalizeText(sh) ? 'selected' : ''}>Usar do app: #${escapeHtml(sh)}</option>`
            ).join('');
            const selectVal = cfg.action === 'map'
              ? `map:${cfg.target}`
              : (cfg.action === 'rename' ? 'rename' : (cfg.action === 'ignore' ? 'ignore' : 'keep'));

            return `
              <div class="bg-gr-bg p-2 rounded-lg border border-gr-border space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <span class="font-bold text-gr-brown text-[11px] truncate block">${escapeHtml(rawCat)}</span>
                    <span class="text-[9px] text-gr-muted">${cfg.count} livro(s)${!cfg.isExact && cfg.suggestion ? ` · Sugestão: <strong class="text-gr-teal">#${escapeHtml(cfg.suggestion)}</strong>` : ''}</span>
                  </div>
                  <select onchange="updateStructuredCategoryRule('${source}', '${escapeAttrJs(rawCat)}', this.value)" class="bg-white rounded-lg border border-gr-border px-2 py-1 text-[10px] font-semibold text-gr-brown max-w-[175px]">
                    <option value="keep" ${selectVal === 'keep' ? 'selected' : ''}>Manter (#${escapeHtml(normalizeText(rawCat))})</option>
                    <optgroup label="Categorias já cadastradas no app">
                      ${appShelfOptions}
                    </optgroup>
                    <option value="rename" ${selectVal === 'rename' ? 'selected' : ''}>Renomear para novo nome...</option>
                    <option value="ignore" ${selectVal === 'ignore' ? 'selected' : ''}>Ignorar / Não importar</option>
                  </select>
                </div>
                ${cfg.action === 'rename' ? `
                  <input type="text" value="${escapeHtml(cfg.target)}" oninput="updateStructuredCategoryRenameText('${source}', '${escapeAttrJs(rawCat)}', this.value)" placeholder="Digite o novo nome da categoria..." class="w-full bg-white rounded-lg border border-gr-teal/40 px-2.5 py-1 text-[11px] text-gr-text" />
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>
  `;

  const editorQ = normalizeText(st.editorSearch);
  const editorVisibleRows = filteredRows.filter(r => !editorQ || normalizeText(`${r.title} ${r.author} ${r.seriesName}`).includes(editorQ));

  const bookEditorHtml = `
    <div class="bg-white p-3 rounded-xl border border-gr-border space-y-2">
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="font-bold text-gr-brown text-[11px] flex items-center gap-1.5">
            <i data-lucide="pen-line" class="w-3.5 h-3.5 text-gr-teal shrink-0"></i>
            <span>Revisar e alterar informações antes de importar</span>
          </div>
          <p class="text-[10px] text-gr-muted mt-0.5">Edite título, autor, situação, páginas, séries ou desmarque livros</p>
        </div>
        <button type="button" onclick="toggleStructuredBookEditor('${source}')" class="shrink-0 px-2.5 py-1 rounded-lg bg-gr-bg hover:bg-gr-tag border border-gr-border text-gr-brown font-bold text-[10px]">
          ${st.showBookEditor ? 'Ocultar lista' : `Editar livros (${filteredRows.length})`}
        </button>
      </div>

      ${st.showBookEditor ? `
        <div class="space-y-2 pt-1">
          <div class="flex items-center gap-1.5">
            <input type="text" value="${escapeHtml(st.editorSearch)}" oninput="setStructuredEditorSearch('${source}', this.value)" placeholder="Buscar livro para editar..." class="flex-1 bg-gr-bg rounded-lg border border-gr-border px-2.5 py-1.5 text-[11px]" />
            <button type="button" onclick="toggleAllStructuredRowsSelection('${source}', true)" class="px-2 py-1.5 rounded-lg bg-gr-bg border border-gr-border text-[10px] font-bold text-gr-teal shrink-0">Todos</button>
            <button type="button" onclick="toggleAllStructuredRowsSelection('${source}', false)" class="px-2 py-1.5 rounded-lg bg-gr-bg border border-gr-border text-[10px] font-semibold text-gr-muted shrink-0">Nenhum</button>
          </div>

          <div class="space-y-1.5 max-h-72 overflow-y-auto">
            ${editorVisibleRows.slice(0, 60).map(r => {
              const isExpanded = st.expandedRowId === r.uid;
              const resolvedTags = resolveRowCategories(source, r);
              const stInfo = getStatusBadgeInfo(r.status);
              return `
                <div class="bg-gr-bg p-2.5 rounded-xl border ${r.selected ? 'border-gr-border' : 'border-red-200 opacity-65'} space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <label class="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                      <input type="checkbox" ${r.selected ? 'checked' : ''} onchange="toggleStructuredRowSelected('${source}', '${escapeAttrJs(r.uid)}')" class="mt-0.5 rounded text-gr-teal" />
                      <div class="min-w-0 flex-1">
                        <div class="font-bold text-gr-brown text-[11px] truncate">${escapeHtml(r.title)}</div>
                        <div class="text-[10px] text-gr-muted truncate">${escapeHtml(r.author)}${r.pages ? ` · ${r.pages} págs` : ''}${r.seriesName ? ` · ${escapeHtml(r.seriesName)}${r.seriesVolume ? ' #' + escapeHtml(r.seriesVolume) : ''}` : ''}</div>
                        <div class="flex flex-wrap items-center gap-1 mt-1">
                          <span class="px-1.5 py-0.5 rounded border text-[9px] font-bold ${stInfo.cls}">${stInfo.label}</span>
                          ${resolvedTags.slice(0, 4).map(t => `<span class="px-1.5 py-0.5 rounded bg-white border border-gr-border text-[9px] text-gr-teal font-semibold">#${escapeHtml(t)}</span>`).join('')}
                        </div>
                      </div>
                    </label>
                    <button type="button" onclick="toggleStructuredRowExpand('${source}', '${escapeAttrJs(r.uid)}')" class="px-2 py-1 rounded-lg bg-white border border-gr-border text-[10px] font-bold text-gr-teal shrink-0">
                      ${isExpanded ? 'Fechar' : 'Alterar'}
                    </button>
                  </div>

                  ${isExpanded ? `
                    <div class="bg-white p-2.5 rounded-lg border border-gr-border space-y-2 text-[11px]">
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Título</label>
                          <input type="text" value="${escapeHtml(r.title)}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'title', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Autor(a)</label>
                          <input type="text" value="${escapeHtml(r.author)}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'author', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                      </div>
                      <div class="grid grid-cols-3 gap-1.5">
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Situação</label>
                          <select onchange="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'status', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-1.5 py-1 text-[10px]">
                            <option value="to-read" ${r.status === 'to-read' ? 'selected' : ''}>Para Ler</option>
                            <option value="reading" ${r.status === 'reading' ? 'selected' : ''}>Lendo</option>
                            <option value="read" ${r.status === 'read' ? 'selected' : ''}>Lido</option>
                            <option value="shelf-only" ${r.status === 'shelf-only' ? 'selected' : ''}>Na Estante</option>
                            <option value="abandoned" ${r.status === 'abandoned' ? 'selected' : ''}>Abandonado</option>
                          </select>
                        </div>
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Páginas</label>
                          <input type="number" min="0" value="${r.pages || ''}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'pages', Number(this.value)||0)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Nota (0-5)</label>
                          <input type="number" min="0" max="5" step="0.5" value="${r.rating || 0}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'rating', Number(this.value)||0)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                      </div>
                      <div class="grid grid-cols-3 gap-1.5">
                        <div class="col-span-2">
                          <label class="block text-[9px] font-bold text-gr-muted">Série / Coleção</label>
                          <input type="text" value="${escapeHtml(r.seriesName)}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'seriesName', this.value)" placeholder="Nome da série" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Vol.</label>
                          <input type="text" value="${escapeHtml(r.seriesVolume)}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'seriesVolume', this.value)" placeholder="1" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-1.5">
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Formato</label>
                          <select onchange="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'format', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-1.5 py-1 text-[10px]">
                            ${state.formats.map(f => `<option value="${escapeHtml(f.id)}" ${r.format === f.id ? 'selected' : ''}>${escapeHtml(f.label)}</option>`).join('')}
                          </select>
                        </div>
                        <div>
                          <label class="block text-[9px] font-bold text-gr-muted">Adicionar tags extras</label>
                          <input type="text" value="${escapeHtml((r.manualExtraTags || []).join(', '))}" oninput="updateStructuredRowField('${source}', '${escapeAttrJs(r.uid)}', 'manualExtraTags', parseTagList(this.value))" placeholder="ex: favoritos, nacional" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
                        </div>
                      </div>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
            ${editorVisibleRows.length > 60 ? `<p class="text-[10px] text-gr-muted text-center py-1">Mostrando os primeiros 60 livros. Use a busca acima para localizar qualquer título.</p>` : ''}
          </div>
        </div>
      ` : ''}
    </div>
  `;

  box.innerHTML = `
    <div class="font-bold text-gr-brown">
      ${readyToImportRows.length} de ${st.rows.length} livro(s) selecionados para importar${st.fileName ? ` (${escapeHtml(st.fileName)})` : ''}.
    </div>

    <div class="bg-white p-2.5 rounded-xl border border-gr-border space-y-1.5">
      <span class="block font-bold text-gr-brown text-[11px]">Filtrar por data (leitura ou cadastro no arquivo):</span>
      <div class="grid grid-cols-2 gap-2">
        <div>
          <label class="block text-[10px] text-gr-muted mb-0.5">Desde</label>
          <input type="date" value="${escapeHtml(st.filters.dateFrom)}" onchange="updateStructuredFilter('${source}', 'dateFrom', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
        </div>
        <div>
          <label class="block text-[10px] text-gr-muted mb-0.5">Até</label>
          <input type="date" value="${escapeHtml(st.filters.dateTo)}" onchange="updateStructuredFilter('${source}', 'dateTo', this.value)" class="w-full bg-gr-bg rounded-lg border border-gr-border px-2 py-1 text-[11px]" />
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">Filtrar Autor(a) (opcional)</label>
        <input type="text" list="${source}_authors_dl" value="${escapeHtml(st.filters.author)}" oninput="updateStructuredFilter('${source}', 'author', this.value)" placeholder="Todos os autores..." class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]" />
        <datalist id="${source}_authors_dl">
          ${authorsSet.map(a => `<option value="${escapeHtml(a)}"></option>`).join('')}
        </datalist>
      </div>
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">${groupLabel}</label>
        <select onchange="updateStructuredFilter('${source}', 'group', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]">
          <option value="all" ${st.filters.group === 'all' ? 'selected' : ''}>${allGroupsLabel} (${groupsSet.length})</option>
          ${groupsSet.map(g => `<option value="${escapeHtml(g)}" ${st.filters.group === g ? 'selected' : ''}>${escapeHtml(g)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">Situação no arquivo</label>
        <select onchange="updateStructuredFilter('${source}', 'status', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]">
          <option value="all" ${st.filters.status === 'all' ? 'selected' : ''}>Todas as situações</option>
          <option value="read" ${st.filters.status === 'read' ? 'selected' : ''}>Apenas Lidos</option>
          <option value="reading" ${st.filters.status === 'reading' ? 'selected' : ''}>Apenas Lendo</option>
          <option value="to-read" ${st.filters.status === 'to-read' ? 'selected' : ''}>Apenas Para Ler</option>
        </select>
      </div>
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">Local físico padrão</label>
        <select onchange="updateStructuredOption('${source}', 'defaultLocation', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]">
          ${state.locations.map(l => `<option value="${escapeHtml(l)}" ${st.options.defaultLocation === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">Posse / Origem padrão</label>
        <select onchange="updateStructuredOption('${source}', 'defaultOwnership', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]">
          ${state.ownerships.map(o => `<option value="${escapeHtml(o.id)}" ${st.options.defaultOwnership === o.id ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block font-bold text-gr-brown mb-1 text-[11px]">Formato padrão</label>
        <select onchange="updateStructuredOption('${source}', 'defaultFormat', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-2.5 py-1.5 text-[11px]">
          <option value="auto" ${st.options.defaultFormat === 'auto' ? 'selected' : ''}>Detectar do arquivo</option>
          ${state.formats.map(f => `<option value="${escapeHtml(f.id)}" ${st.options.defaultFormat === f.id ? 'selected' : ''}>${escapeHtml(f.label)}</option>`).join('')}
        </select>
      </div>
    </div>

    ${categoryMapperHtml}
    ${bookEditorHtml}

    <div class="space-y-1.5">
      <label class="block font-bold text-gr-brown text-[11px]">Etiquetas / Hashtags para aplicar aos livros importados:</label>
      <input type="text" value="${escapeHtml(st.options.customTags)}" oninput="updateStructuredOption('${source}', 'customTags', this.value)" placeholder="Ex: ${source}, importado2026, favoritos" class="w-full bg-white rounded-xl border border-gr-border px-3 py-1.5 text-[11px]" />
      <label class="flex items-center gap-2 text-gr-brown font-medium cursor-pointer pt-0.5">
        <input type="checkbox" ${st.options.includeOriginalCategories ? 'checked' : ''} onchange="updateStructuredOption('${source}', 'includeOriginalCategories', this.checked)" class="rounded text-gr-teal" />
        <span>${origCatCheckLabel}</span>
      </label>
    </div>

    <div class="space-y-1.5">
      <label class="block font-bold text-gr-brown text-[11px]">Se encontrar livro já cadastrado:</label>
      <select onchange="updateStructuredOption('${source}', 'duplicatePolicy', this.value)" class="w-full bg-white rounded-xl border border-gr-border px-3 py-1.5 text-[11px]">
        <option value="skip" ${st.options.duplicatePolicy === 'skip' ? 'selected' : ''}>Ignorar duplicados (manter meu cadastro atual)</option>
        <option value="merge" ${st.options.duplicatePolicy === 'merge' ? 'selected' : ''}>Mesclar etiquetas, séries e atualizar dados faltantes</option>
        <option value="add" ${st.options.duplicatePolicy === 'add' ? 'selected' : ''}>Importar mesmo assim como novo registro</option>
      </select>
    </div>

    <label class="flex items-center gap-2 text-gr-brown font-medium cursor-pointer">
      <input type="checkbox" ${st.options.extractSeries ? 'checked' : ''} onchange="updateStructuredOption('${source}', 'extractSeries', this.checked)" class="rounded text-gr-teal" />
      <span>Extrair séries e volumes automaticamente</span>
    </label>

    <label class="flex items-center gap-2 text-gr-brown font-medium cursor-pointer">
      <input type="checkbox" ${st.options.fetchCovers ? 'checked' : ''} onchange="updateStructuredOption('${source}', 'fetchCovers', this.checked)" class="rounded text-gr-teal" />
      <span>Buscar capas automaticamente após importar</span>
    </label>
  `;

  refreshIcons();
}

export function updateStructuredFilter(source, key, val) {
  if (!state.structuredImportState[source]) return;
  state.structuredImportState[source].filters[key] = val;
  renderStructuredImportPanel(source);
}

export function updateStructuredOption(source, key, val) {
  if (!state.structuredImportState[source]) return;
  state.structuredImportState[source].options[key] = val;
  if (key === 'customTags' || key === 'includeOriginalCategories') {
    renderStructuredImportPanel(source);
  }
}

export function toggleStructuredCategoryMapper(source) {
  if (!state.structuredImportState[source]) return;
  state.structuredImportState[source].showCategoryMapper = !state.structuredImportState[source].showCategoryMapper;
  renderStructuredImportPanel(source);
}

export function applyAllCategorySuggestions(source) {
  const st = state.structuredImportState[source];
  if (!st) return;
  let count = 0;
  for (const cfg of Object.values(st.categoryMap)) {
    if (!cfg.isExact && cfg.suggestion) {
      cfg.action = 'map';
      cfg.target = cfg.suggestion;
      count++;
    }
  }
  st.showCategoryMapper = true;
  renderStructuredImportPanel(source);
  showToast(`${count} categoria(s) vinculadas às do seu app!`);
}

export function updateStructuredCategoryRule(source, rawCat, selectVal) {
  const st = state.structuredImportState[source];
  if (!st || !st.categoryMap[rawCat]) return;
  if (selectVal === 'keep') {
    st.categoryMap[rawCat].action = 'keep';
    st.categoryMap[rawCat].target = normalizeText(rawCat);
  } else if (selectVal === 'ignore') {
    st.categoryMap[rawCat].action = 'ignore';
    st.categoryMap[rawCat].target = '';
  } else if (selectVal === 'rename') {
    st.categoryMap[rawCat].action = 'rename';
    st.categoryMap[rawCat].target = normalizeText(rawCat);
  } else if (selectVal.startsWith('map:')) {
    st.categoryMap[rawCat].action = 'map';
    st.categoryMap[rawCat].target = selectVal.slice(4);
  }
  renderStructuredImportPanel(source);
}

export function updateStructuredCategoryRenameText(source, rawCat, newName) {
  const st = state.structuredImportState[source];
  if (!st || !st.categoryMap[rawCat]) return;
  st.categoryMap[rawCat].target = newName;
}

export function toggleStructuredBookEditor(source) {
  if (!state.structuredImportState[source]) return;
  state.structuredImportState[source].showBookEditor = !state.structuredImportState[source].showBookEditor;
  renderStructuredImportPanel(source);
}

export function setStructuredEditorSearch(source, val) {
  if (!state.structuredImportState[source]) return;
  state.structuredImportState[source].editorSearch = val;
  renderStructuredImportPanel(source);
}

export function toggleAllStructuredRowsSelection(source, checked) {
  const filtered = getFilteredRowsForStructuredImport(source);
  for (const r of filtered) r.selected = Boolean(checked);
  renderStructuredImportPanel(source);
}

export function toggleStructuredRowSelected(source, uid) {
  const st = state.structuredImportState[source];
  const row = st?.rows?.find(r => r.uid === uid);
  if (!row) return;
  row.selected = !row.selected;
  renderStructuredImportPanel(source);
}

export function toggleStructuredRowExpand(source, uid) {
  const st = state.structuredImportState[source];
  if (!st) return;
  st.expandedRowId = st.expandedRowId === uid ? '' : uid;
  renderStructuredImportPanel(source);
}

export function updateStructuredRowField(source, uid, field, val) {
  const st = state.structuredImportState[source];
  const row = st?.rows?.find(r => r.uid === uid);
  if (!row) return;
  row[field] = val;
}

export async function executeStructuredImport(source) {
  const st = state.structuredImportState[source];
  if (!st) return;

  const rowsToImport = getFilteredRowsForStructuredImport(source).filter(r => r.selected);
  if (rowsToImport.length === 0) {
    showToast('Nenhum livro selecionado para importar.');
    return;
  }

  const {
    defaultLocation,
    defaultOwnership,
    defaultFormat,
    duplicatePolicy,
    extractSeries,
    fetchCovers
  } = st.options;

  const changedBooks = [];
  let addedCount = 0;
  let mergedCount = 0;

  for (const r of rowsToImport) {
    const finalTitle = extractSeries ? (r.title || r.rawTitle) : (r.rawTitle || r.title);
    const finalCategories = resolveRowCategories(source, r);

    for (const cat of finalCategories) {
      if (cat && !state.shelves.includes(cat)) {
        state.shelves.push(cat);
      }
    }

    const finalFormat = defaultFormat === 'auto' ? (r.format || 'fisico') : defaultFormat;
    const finalLocation = r.location || defaultLocation || state.locations[0] || 'Em Casa';
    const finalOwnership = r.ownership || defaultOwnership || 'pessoal';

    const hasSeries = (extractSeries || st.showBookEditor) && r.seriesName;
    const seriesEntry = hasSeries
      ? { name: r.seriesName, volume: r.seriesVolume || '1', readingOrder: r.seriesVolume || '1' }
      : null;

    const existing = state.books.find(b =>
      normalizeText(b.title) === normalizeText(finalTitle) &&
      normalizeText(b.author) === normalizeText(r.author)
    );

    if (existing && duplicatePolicy === 'skip') continue;

    if (existing && duplicatePolicy === 'merge') {
      existing.shelves = Array.from(new Set([...(existing.shelves || []), ...finalCategories]));
      if (!existing.pages && r.pages) existing.pages = r.pages;
      if (!existing.isbn && r.isbn) existing.isbn = r.isbn;
      if (!existing.publisher && r.publisher) existing.publisher = r.publisher;
      if (!existing.rating && r.rating) existing.rating = r.rating;
      if (!existing.notes && r.review) existing.notes = r.review;
      if (seriesEntry) addSeriesToBook(existing, seriesEntry);
      existing.updatedAt = Date.now();
      changedBooks.push(existing);
      mergedCount++;
      continue;
    }

    const now = Date.now();
    const bookObj = {
      id: generateLocalId('book'),
      title: finalTitle,
      author: r.author || 'Autor desconhecido',
      pages: Number(r.pages) || 0,
      isbn: r.isbn || '',
      publisher: r.publisher || '',
      format: finalFormat,
      location: finalLocation,
      ownership: finalOwnership,
      status: r.status || 'to-read',
      readDate: r.status === 'read' ? (r.dateRead || getLocalTodayISO()) : '',
      rating: Number(r.rating) || 0,
      shelves: finalCategories,
      impressions: [],
      notes: r.review || '',
      dataSource: source,
      createdAt: now,
      updatedAt: now
    };
    setBookSeriesList(bookObj, seriesEntry ? [seriesEntry] : []);
    state.books.unshift(bookObj);
    changedBooks.push(bookObj);
    addedCount++;
  }

  await persistSettingsToCloud();
  await persistBooksBatchToCloud(changedBooks);
  closeGoodreadsImportModal();
  renderBooks();
  updateAccountUI();

  const sourceLabel = source === 'librarything' ? 'LibraryThing' : 'Goodreads';
  showToast(`${sourceLabel}: ${addedCount} importado(s), ${mergedCount} mesclado(s)!`);

  if (fetchCovers && changedBooks.length > 0) {
    autoFetchMissingCoversInBackground(changedBooks.slice(0, 20));
  }
}

export function runLibraryThingSampleTest(testNum) {
  if (testNum === 1) {
    const sampleTsv1 = [
      'Title\tPrimary Author\tPages\tISBNs\tPublication\tRating\tDate Read\tEntry Date\tCollections\tTags\tMedia\tReview',
      'O Nome do Vento (A Crônica do Matador do Rei, #1)\tPatrick Rothfuss\t656\t9788599296493\tArqueiro\t5\t2026-03-15\t2026-01-10\tRead, Your library\tfantasy, favourites, magia\tPaperback\tNarrativa envolvente e poética.',
      'Duna (Crônicas de Duna, #1)\tFrank Herbert\t680\t9788576573135\tAleph\t4.5\t2026-06-20\t2026-04-02\tRead, Your library\tscience-fiction, classicos\tHardcover\tObra-prima da ficção científica.',
      'Orgulho e Preconceito\tJane Austen\t424\t9788544001820\tMartin Claret\t5\t\t2026-08-12\tTo read, Your library\tclassics, romance\tPaperback\t'
    ].join('\n');
    processLibraryThingTsvContent(sampleTsv1, 'teste1_librarything_colecoes.tsv');
    showToast('Teste 1 (LibraryThing .tsv) carregado!');
  } else {
    const sampleTsv2 = [
      'Title\tPrimary Author\tPages\tISBNs\tPublication\tRating\tDate Read\tEntry Date\tCollections\tTags\tMedia\tReview',
      'O Caminho dos Reis (Os Relatos da Guerra das Tempestades, #1)\tBrandon Sanderson\t1240\t9788556511539\tTrama\t5\t2026-09-10\t2026-07-01\tCurrently reading\thigh-fantasy, cosmere\tKindle\tConstrução de mundo impressionante.',
      'Palavras de Radiância (Os Relatos da Guerra das Tempestades, #2)\tBrandon Sanderson\t1328\t9788556511850\tTrama\t0\t\t2026-09-11\tTo read\thigh-fantasy, cosmere\tKindle\t',
      'Sapiens: Uma Breve História da Humanidade\tYuval Noah Harari\t464\t9788525432186\tL&PM\t4\t2025-11-28\t2025-10-05\tRead\thistory, philosophy\tPaperback\tExcelente panorama histórico.'
    ].join('\n');
    processLibraryThingTsvContent(sampleTsv2, 'teste2_librarything_series_datas.tsv');
    showToast('Teste 2 (LibraryThing .tsv) carregado!');
  }
}

export function runGoodreadsSampleTest(testNum) {
  if (testNum === 1) {
    const sampleCsv1 = [
      'Title,Author,ISBN13,My Rating,Publisher,Binding,Number of Pages,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review',
      '"O Hobbit (Terra-média, #1)","J.R.R. Tolkien","9788595084742",5,"HarperCollins","Hardcover",336,"2026/02/18","2026/01/05","fantasy, favourites, aventura","read","Uma aventura inesquecível."',
      '"Neuromancer (Sprawl, #1)","William Gibson","9788576573005",4,"Aleph","Paperback",320,"","2026/05/14","science-fiction, cyberpunk","to-read",""',
      '"1984","George Orwell","9788535914849",5,"Companhia das Letras","Paperback",416,"2026/07/22","2026/06/01","classics, distopia","read","Leitura obrigatória."'
    ].join('\n');
    processGoodreadsCsvContent(sampleCsv1, 'teste1_goodreads_estantes.csv');
    showToast('Teste 1 (Goodreads .csv) carregado!');
  } else {
    const sampleCsv2 = [
      'Title,Author,ISBN13,My Rating,Publisher,Binding,Number of Pages,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review',
      '"A Sociedade do Anel (O Senhor dos Anéis, #1)","J.R.R. Tolkien","9788595084759",5,"HarperCollins","Kindle Edition",576,"2026/04/10","2026/03/01","fantasy, favoritos","read","Início épico da jornada."',
      '"As Duas Torres (O Senhor dos Anéis, #2)","J.R.R. Tolkien","9788595084766",5,"HarperCollins","Kindle Edition",464,"2026/05/29","2026/04/12","fantasy, favoritos","currently-reading",""',
      '"Meditacoes","Marco Aurelio","9788552100638",4,"Edipro","Paperback",160,"2025/12/19","2025/11/02","philosophy, classics","read","Reflexões estoicas atemporais."'
    ].join('\n');
    processGoodreadsCsvContent(sampleCsv2, 'teste2_goodreads_series_leituras.csv');
    showToast('Teste 2 (Goodreads .csv) carregado!');
  }
}

export function handleKindleClippingsSelect(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => processKindleClippingsContent(String(reader.result || ''), file.name);
  reader.readAsText(file, 'UTF-8');
}

export function reparseLastKindleClippings() {
  if (state.lastKindleRawText) processKindleClippingsContent(state.lastKindleRawText, 'My Clippings.txt');
}

export function processKindleClippingsContent(text, fileName) {
  state.lastKindleRawText = text;
  const includeBookmarks = Boolean(document.getElementById('kindleIncludeBookmarks')?.checked);
  state.parsedKindleClippings = parseKindleClippingsBlocks(text, includeBookmarks);

  const box = document.getElementById('kindlePreviewBox');
  const btn = document.getElementById('confirmKindleImportBtn');
  const sum = document.getElementById('kindleSummaryText');

  if (state.parsedKindleClippings.length === 0) {
    showToast('Nenhum destaque encontrado no arquivo.');
    box?.classList.add('hidden');
    if (btn) btn.disabled = true;
    return;
  }

  if (sum) sum.textContent = `${state.parsedKindleClippings.length} destaque(s) encontrados em "${fileName}".`;
  box?.classList.remove('hidden');
  if (btn) btn.disabled = false;
}

export async function executeKindleClippingsImport() {
  if (state.parsedKindleClippings.length === 0) return;
  const createMissing = Boolean(document.getElementById('kindleCreateMissingBooks')?.checked);
  const touched = new Set();
  let importedCount = 0;

  for (const clip of state.parsedKindleClippings) {
    let book = state.books.find(b => normalizeText(b.title) === normalizeText(clip.title));
    if (!book && createMissing) {
      const now = Date.now();
      book = {
        id: generateLocalId('book'),
        title: clip.title,
        author: clip.author,
        format: 'ebook',
        location: 'Kindle / Nuvem',
        ownership: 'pessoal',
        status: 'read',
        shelves: ['kindle'],
        journalEntries: [],
        createdAt: now,
        updatedAt: now
      };
      setBookSeriesList(book, []);
      state.books.unshift(book);
    }
    if (!book) continue;
    if (!Array.isArray(book.journalEntries)) book.journalEntries = [];
    const dup = book.journalEntries.some(e => e.quote === clip.quote);
    if (!dup) {
      book.journalEntries.unshift({
        id: generateLocalId('j'),
        date: getLocalTodayISO(),
        quote: clip.quote,
        note: '',
        page: clip.page,
        tags: ['kindle']
      });
      touched.add(book);
      importedCount++;
    }
  }

  await persistBooksBatchToCloud(Array.from(touched));
  closeGoodreadsImportModal();
  renderBooks();
  showToast(`${importedCount} grifo(s) do Kindle importados!`);
}
